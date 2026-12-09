"""API do jogo-nba-eras: o simulador servido em endereços para o front.

Rodar da raiz do projeto: uvicorn --app-dir scripts api:app --reload
Documentação interativa: http://localhost:8000/docs (desligada em produção)

Variáveis de ambiente (todas opcionais na máquina local):
- AMBIENTE=producao: desliga /docs e liga HSTS e a política de conteúdo mais fechada;
- ORIGENS_DO_FRONT: endereços do front que podem chamar a API, separados por vírgula;
- BANCO_NBA: caminho do banco (em produção, deploy/nba_eras_api.db; veja scripts/banco.py);
- LIMITE_SIMULACOES e LIMITE_GERAL: pedidos por minuto e por IP em POST /serie e /revelar e no resto;
- PROXIES_NA_FRENTE: quantos proxies acrescentam o IP em X-Forwarded-For (no Render, 1). 0 usa o IP da conexão;
- DIAGNOSTICO_IP=1: liga GET /diagnostico/ip, para conferir PROXIES_NA_FRENTE depois do deploy (desligue em seguida).
"""

import json
import os
import threading
import time
from collections import defaultdict
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated, Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from banco import conectar_leitura
from confronto import (carregar_elenco, estilo_na_era, mvp_da_serie, narrar_serie, preparar, siglas_do_confronto,
                       simular_confronto)
from elenco import carregar_somas, rotacao
from eras import ERAS, ambiente, carregar
from series_reais import campeoes, montar_series
from textos import DESCRICOES_ERAS, ESTILOS, IDIOMAS, ROTULOS_ERAS

SIMULACOES = 10000
PRODUCAO = os.environ.get("AMBIENTE", "").lower() == "producao"
# Endereços do front que podem chamar a API pelo navegador. Padrão: o Vite nesta máquina; para abrir no celular
# ou em produção, defina ORIGENS_DO_FRONT com os endereços separados por vírgula.
ORIGENS_DO_FRONT = [o.strip().rstrip("/") for o in
                    os.environ.get("ORIGENS_DO_FRONT", "http://localhost:5173,http://127.0.0.1:5173").split(",")
                    if o.strip()]
LIMITE_SIMULACOES = int(os.environ.get("LIMITE_SIMULACOES", 20))
LIMITE_GERAL = int(os.environ.get("LIMITE_GERAL", 120))
PROXIES_NA_FRENTE = int(os.environ.get("PROXIES_NA_FRENTE", 0))
DIAGNOSTICO_IP = os.environ.get("DIAGNOSTICO_IP") == "1"
ROTAS_PESADAS = {"/serie", "/revelar"}
# Simulações ao mesmo tempo: no plano grátis há um décimo de CPU, então mais que isso só enfileira.
SIMULACOES_SIMULTANEAS = threading.BoundedSemaphore(int(os.environ.get("SIMULACOES_SIMULTANEAS", 2)))
ESPERA_MAXIMA = 60
# Selos de estilo: coluna, sentido (+1 = acima da média é bom) e chave do texto (em textos.ESTILOS). Entram os desvios de 1 espalhamento ou mais.
SELOS = [
    ("rel_ortg", 1, "ataque"),
    ("rel_drtg", -1, "defesa"),
    ("rel_fg3a_rate", 1, "volume_3"),
    ("rel_fg3_pct", 1, "mira_3"),
    ("rel_orb_pct", 1, "rebote_of"),
    ("rel_drb_pct", 1, "rebote_def"),
    ("rel_pace", 1, "correria"),
    ("rel_pace", -1, "cadencia"),
    ("rel_tov_pct", -1, "cuida"),
    ("rel_opp_tov_pct", 1, "rouba"),
    ("rel_fta_rate", 1, "linha"),
    ("rel_opp_fg2_pct", -1, "garrafao"),
    ("rel_opp_fg3_pct", -1, "perimetro"),
]
MAXIMO_SELOS = 3
DADOS = {}


@asynccontextmanager
async def ciclo_de_vida(_app):
    conexao = conectar_leitura()
    try:
        DADOS.update(carregar(conexao))
        DADOS["campeoes"] = campeoes(montar_series(conexao))
    finally:
        conexao.close()
    yield


app = FastAPI(title="jogo-nba-eras", description="Best-of-7 series between NBA teams from different eras.",
              lifespan=ciclo_de_vida, docs_url=None if PRODUCAO else "/docs", redoc_url=None,
              openapi_url=None if PRODUCAO else "/openapi.json")


class LimitePorIp:
    """Janela fixa de um minuto por IP e grupo de rotas, na memória (há um processo só)."""

    def __init__(self):
        self.contagens = defaultdict(int)
        self.trava = threading.Lock()
        self.minuto_atual = None

    def permitir(self, ip, grupo, limite):
        minuto = int(time.time() // 60)
        with self.trava:
            if minuto != self.minuto_atual:
                self.contagens.clear()
                self.minuto_atual = minuto
            self.contagens[(ip, grupo)] += 1
            return self.contagens[(ip, grupo)] <= limite


LIMITE = LimitePorIp()


def ip_do_cliente(request):
    """IP de quem chamou. Atrás de proxies, vale o que o proxy mais próximo de nós acrescentou em X-Forwarded-For:
    os primeiros itens da lista podem ter sido inventados pelo próprio cliente."""
    if PROXIES_NA_FRENTE > 0:
        ips = [ip.strip() for ip in request.headers.get("x-forwarded-for", "").split(",") if ip.strip()]
        if len(ips) >= PROXIES_NA_FRENTE:
            return ips[-PROXIES_NA_FRENTE]
    return request.client.host if request.client else "desconhecido"


@app.middleware("http")
async def limitar_pedidos(request: Request, chamar):
    if request.method != "OPTIONS":
        pesada = request.url.path in ROTAS_PESADAS
        grupo, limite = ("simulacoes", LIMITE_SIMULACOES) if pesada else ("geral", LIMITE_GERAL)
        if not LIMITE.permitir(ip_do_cliente(request), grupo, limite):
            return JSONResponse({"detail": "Too many requests. Wait a minute and try again."}, status_code=429,
                                headers={"Retry-After": str(60 - int(time.time()) % 60)})
    return await chamar(request)


@app.middleware("http")
async def cabecalhos_de_seguranca(request: Request, chamar):
    resposta = await chamar(request)
    resposta.headers["X-Content-Type-Options"] = "nosniff"
    resposta.headers["X-Frame-Options"] = "DENY"
    resposta.headers["Referrer-Policy"] = "no-referrer"
    resposta.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if PRODUCAO:
        # A API só devolve JSON: nada de scripts, estilos ou molduras. (O /docs precisa disso, por isso só em produção.)
        resposta.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        resposta.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if request.method == "GET" and resposta.status_code == 200:
        # Os dados só mudam num novo deploy: navegador e CDN podem guardar por uma hora.
        resposta.headers.setdefault("Cache-Control", "public, max-age=3600")
    return resposta


# Adicionados por último para ficarem por fora: as respostas 429 também levam os cabeçalhos de CORS
# (senão o navegador mostraria um erro de CORS no lugar do "espere um minuto") e saem comprimidas.
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=ORIGENS_DO_FRONT, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type"], max_age=86400)

Temporada = Annotated[str, Field(pattern=r"^\d{4}-\d{2}$", examples=["2009-10"])]
Idioma = Literal[IDIOMAS]
TimeId = Annotated[int, Field(ge=1, le=2**31 - 1, description="team_id, como vem de /times", examples=[1610612747])]


class Confronto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    temporada_a: Temporada
    time_a: TimeId
    temporada_b: Temporada
    time_b: TimeId
    era: str = Field(default="anos 2000", max_length=12,
                     description="Nome da década (de /eras) ou uma temporada, como 2004-05")
    mando: Literal["a", "b", "neutro"] = "a"


class PedidoSerie(Confronto):
    semente: int = Field(default=0, ge=0, le=2**31 - 1, description="A mesma semente devolve a mesma série")
    idioma: Idioma = "en"


def nativo(valor):
    """Converte números do numpy e tabelas do pandas para tipos que viram JSON."""
    if isinstance(valor, dict):
        return {k: nativo(v) for k, v in valor.items()}
    if isinstance(valor, (list, tuple)):
        return [nativo(v) for v in valor]
    if isinstance(valor, pd.DataFrame):
        return nativo(valor.to_dict("records"))
    if isinstance(valor, np.generic):
        return valor.item()
    return valor


def em_json(valor):
    """Resposta já serializada: é o que fica no cache, bem menor que os objetos do Python."""
    return json.dumps(nativo(valor), ensure_ascii=False, separators=(",", ":")).encode()


def resposta_json(corpo):
    return Response(content=corpo, media_type="application/json")


def buscar_time(temporada, team_id):
    try:
        return DADOS["times"].loc[(temporada, team_id)]
    except KeyError:
        raise HTTPException(404, f"Team {team_id} not found in {temporada}") from None


def validar_era(era):
    if era not in ERAS and era not in DADOS["liga"].index:
        raise HTTPException(422, f"Era '{era}' does not exist. Use one of {list(ERAS)} or a season.")


def resumo_do_time(time, sigla):
    return {"id": time.name[1], "temporada": time.name[0], "sigla": sigla, "nome": time.team_name,
            "vitorias": time.vitorias, "derrotas": time.jogos - time.vitorias,
            "campeao": time.name in DADOS["campeoes"]}


def preparar_confronto(pedido):
    validar_era(pedido.era)
    a = buscar_time(pedido.temporada_a, pedido.time_a)
    b = buscar_time(pedido.temporada_b, pedido.time_b)
    return a, b, siglas_do_confronto(a, b)


def com_vaga_para_simular(funcao, *args):
    """Roda uma simulação pesada esperando a vez; se a fila demorar demais, pede para tentar depois."""
    if not SIMULACOES_SIMULTANEAS.acquire(timeout=ESPERA_MAXIMA):
        raise HTTPException(503, "The simulator is busy. Try again in a moment.")
    try:
        return funcao(*args)
    finally:
        SIMULACOES_SIMULTANEAS.release()


@lru_cache(maxsize=64)
def elenco(temporada, team_id):
    return carregar_elenco(DADOS, (temporada, team_id))


@lru_cache(maxsize=8)
def somas_da_temporada(temporada):
    conexao = conectar_leitura()
    try:
        return carregar_somas(conexao, temporada)
    finally:
        conexao.close()


def selos(time, da_temporada, idioma):
    escores = []
    for coluna, sentido, chave in SELOS:
        espalhamento = da_temporada[coluna].std()
        if not espalhamento > 0:
            continue  # bola de 3 antes de 1979-80: todos com 0, ninguém se destaca
        z = sentido * (time[coluna] - da_temporada[coluna].mean()) / espalhamento
        if z >= 1:
            escores.append((z, chave))
    return [ESTILOS[idioma][chave] for _, chave in sorted(escores, reverse=True)[:MAXIMO_SELOS]]


@app.get("/saude")
def saude():
    return {"status": "ok", "temporadas": len(DADOS["liga"])}


if DIAGNOSTICO_IP:
    @app.get("/diagnostico/ip")
    def diagnostico_ip(request: Request):
        """Mostra o X-Forwarded-For que chegou e o IP que o limite usaria. Com um X-Forwarded-For inventado no
        pedido, o IP usado não pode mudar."""
        return {"x_forwarded_for": request.headers.get("x-forwarded-for"), "ip_usado": ip_do_cliente(request)}


@app.get("/temporadas")
def temporadas():
    return sorted(DADOS["liga"].index, reverse=True)


@lru_cache(maxsize=None)
def times_da_temporada(temporada, idioma):
    da_temporada = DADOS["times"].loc[temporada]
    somas = somas_da_temporada(temporada)
    resposta = []
    for team_id, time in da_temporada.sort_values("team_name").iterrows():
        rot = rotacao(somas, team_id).assign(ppg=lambda r: r.pts / r.jogos).nlargest(3, "ppg")
        resposta.append({
            "id": team_id, "sigla": time.team_abbreviation, "nome": time.team_name,
            "vitorias": time.vitorias, "derrotas": time.jogos - time.vitorias,
            "saldo": round(float(time.net), 1), "forca": round(float(time.forca), 1),
            "campeao": (temporada, team_id) in DADOS["campeoes"],
            # Parte dos números do time foi estimada (completar.py): a NBA não registrou tudo nos anos 70 e 80.
            "estimado": bool(time.estimado),
            "selos": selos(time, da_temporada, idioma),
            "destaques": [{"jogador": n, "pontos_por_jogo": round(float(p), 1)} for n, p in zip(rot.player_name, rot.ppg)],
        })
    return em_json(resposta)


@app.get("/times")
def times(temporada: Annotated[str, Query(max_length=7, examples=["2016-17"])], idioma: Idioma = "en"):
    if temporada not in DADOS["liga"].index:
        raise HTTPException(404, f"Season '{temporada}' not found")
    return resposta_json(times_da_temporada(temporada, idioma))


@app.get("/eras")
def eras(idioma: Idioma = "en"):
    resposta = []
    for nome, (inicio, fim) in ERAS.items():
        liga, _ = ambiente(DADOS, nome)
        resposta.append({
            "nome": nome, "rotulo": ROTULOS_ERAS[idioma][nome], "descricao": DESCRICOES_ERAS[idioma][nome], "inicio": inicio, "fim": fim,
            "ritmo": round(float(liga.pace), 1), "volume_de_3": round(float(liga.fg3a_rate), 3),
            "pontos_por_arremesso_de_2": round(float(2 * liga.fg2_pct), 2),
            # Antes de 1979-80 não havia linha de 3: sem valor, em vez de um 0 que parece medido.
            "pontos_por_arremesso_de_3": round(float(3 * liga.fg3_pct), 2) if liga.fg3a_rate > 0 else None,
        })
    return resposta


def jogo_para_json(j):
    return {
        "numero": j["jogo"], "a_em_casa": j["a_em_casa"], "pts_a": j["pts_a"], "pts_b": j["pts_b"],
        "vitorias_a": j["vitorias_a"], "vitorias_b": j["vitorias_b"], "prorrogacoes": j["prorrogacoes"],
        "decisivo": j["decisivo"], "manchete": j["manchete"],
        "lideres": [{e: {"jogador": n, "valor": v} for e, (n, v) in lado.items()} for lado in j["lideres"]],
        "destaques": [{"selo": s, "texto": t} for s, t in j["destaques"]],
        "box_a": j["box_a"], "box_b": j["box_b"],
        "lances": j["lances"], "inicio_do_final": j["inicio_final"],
        "cesta_da_vitoria": j["cesta_da_vitoria"], "empates_no_estouro": j["empates_no_estouro"],
    }


# Chave dos caches: os campos do pedido, na ordem do modelo (a mesma série sai igual para a mesma chave).
def chave(pedido):
    return tuple(pedido.model_dump().values())


@lru_cache(maxsize=64)
def serie_pronta(temporada_a, time_a, temporada_b, time_b, era, mando, semente, idioma):
    a, b = DADOS["times"].loc[(temporada_a, time_a)], DADOS["times"].loc[(temporada_b, time_b)]
    sigla_a, sigla_b = siglas_do_confronto(a, b)
    elencos = (elenco(temporada_a, time_a), elenco(temporada_b, time_b))
    jogos = narrar_serie(DADOS, a, b, era, elencos, mando, (sigla_a, sigla_b), seed=semente, idioma=idioma)
    a_venceu = jogos[-1]["vitorias_a"] == 4
    return em_json({
        "time_a": resumo_do_time(a, sigla_a), "time_b": resumo_do_time(b, sigla_b),
        "era": era, "mando": mando, "semente": semente,
        "vencedor": "a" if a_venceu else "b",
        "mvp": mvp_da_serie(jogos, a_venceu),
        "jogos": [jogo_para_json(j) for j in jogos],
    })


@app.post("/serie")
def serie(pedido: PedidoSerie):
    """Uma série possível, jogo a jogo. Não traz chances: elas ficam para /revelar, no fim."""
    preparar_confronto(pedido)
    return resposta_json(com_vaga_para_simular(serie_pronta, *chave(pedido)))


@lru_cache(maxsize=256)
def revelacao_pronta(temporada_a, time_a, temporada_b, time_b, era, mando):
    a, b = DADOS["times"].loc[(temporada_a, time_a)], DADOS["times"].loc[(temporada_b, time_b)]
    sigla_a, sigla_b = siglas_do_confronto(a, b)
    # Semente fixa: as chances de um confronto são sempre as mesmas.
    r = simular_confronto(DADOS, a, b, era, mando, n=SIMULACOES, seed=1)
    ta, tb, liga = preparar(DADOS, a, b, era)
    return em_json({
        "time_a": resumo_do_time(a, sigla_a), "time_b": resumo_do_time(b, sigla_b),
        "simulacoes": SIMULACOES,
        "chance_a": r["chance_a"], "chance_b": 1 - r["chance_a"],
        "placares": {lado: {f"4-{j - 4}": r["placares"][f"{lado} em {j}"] for j in range(4, 8)} for lado in ("a", "b")},
        "media_pts_a": r["media_pts_a"], "media_pts_b": r["media_pts_b"], "jogos_medios": r["jogos_medios"],
        "estilos": {"a": estilo_na_era(ta, liga), "b": estilo_na_era(tb, liga)},
    })


@app.post("/revelar")
def revelar(pedido: Confronto):
    """As chances de cada time, a distribuição de 4-0 a 4-3 e como cada um joga na era escolhida."""
    preparar_confronto(pedido)
    return resposta_json(com_vaga_para_simular(revelacao_pronta, *chave(pedido)))
