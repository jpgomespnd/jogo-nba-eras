"""Gera o "Confronto do Dia": dois times fortes de décadas diferentes numa série melhor de 7, em quadra neutra,
no ambiente de uma era sorteada. A série já vem jogada (com semente), para todo mundo palpitar na mesma.

Quem joga palpita antes da série quem vence e em quantos jogos, e quem será o MVP; depois palpita jogo a jogo,
vendo cada resultado. Cada dia vira um JSON em front/src/diarios/dados/confronto/, carregado só no dia.

Uso: python scripts/diario_confronto.py [--inicio 2026-12-08] [--dias 365]

Como em diarios.py, os dias até hoje (inclusive) já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta

import pandas as pd

from banco import conectar_leitura
from confronto import carregar_elenco, mvp_da_serie, narrar_serie, siglas_do_confronto, simular_confronto
from diarios import INICIO_PADRAO, DIAS_PADRAO, PASTA_DADOS, gravar
from elenco import carregar_somas
from eras import ERAS, carregar
from series_reais import campeoes, montar_series

PASTA_CONFRONTO = PASTA_DADOS / "confronto"
ARQUIVO_INDICE = PASTA_DADOS / "confronto.json"
SEMENTE = 2027

# Entram os campeões e os times com 67% de vitórias ou mais (55 numa temporada de 82 jogos).
APROVEITAMENTO_MINIMO = 55 / 82
# Confronto equilibrado: o favorito com no máximo 75% de chance (numa simulação rápida, só para filtrar).
CHANCE_MAXIMA = 0.75
SIMULACOES_DO_FILTRO = 1000
TENTATIVAS = 60
# O mesmo time-temporada não volta antes deste intervalo.
DIAS_SEM_REPETIR = 60


def decada(temporada):
    return int(temporada[:3])


def candidatos(times, campeoes_):
    """Chaves (temporada, team_id) dos times que entram no sorteio."""
    fortes = times.vitorias / times.jogos >= APROVEITAMENTO_MINIMO
    return sorted(chave for chave, forte in fortes.items() if forte or chave in campeoes_)


def sortear_confronto(pool, rng, recentes, chance_de):
    """Dois times de décadas diferentes, fora de recentes, com o favorito até CHANCE_MAXIMA.

    chance_de(a, b): chance de a vencer b (numa simulação rápida). Depois de TENTATIVAS sem achar um confronto
    equilibrado, fica com o mais equilibrado visto.
    """
    livres = [c for c in pool if c not in recentes]
    melhor = None
    for _ in range(TENTATIVAS):
        a = rng.choice(livres)
        outros = [c for c in livres if decada(c[0]) != decada(a[0])]
        if not outros:
            continue
        b = rng.choice(outros)
        favorito = max(chance := chance_de(a, b), 1 - chance)
        if melhor is None or favorito < melhor[0]:
            melhor = (favorito, a, b)
        if favorito <= CHANCE_MAXIMA:
            break
    if melhor is None:
        raise ValueError("Faltaram times de décadas diferentes para montar o confronto.")
    return melhor[1], melhor[2]


def ordem_das_eras(dias, rng):
    """Eras em rodízio: cada volta passa por todas, numa ordem sorteada."""
    ordem = []
    while len(ordem) < dias:
        volta = list(ERAS)
        rng.shuffle(volta)
        ordem += volta
    return ordem[:dias]


def elenco_do_time(dados, chave, somas):
    """Rotação de playoff do time (quem pode ser MVP), com pontos por jogo na temporada."""
    elencos, taxas = carregar_elenco(dados, chave)
    rot = elencos["playoffs"]["jogadores"]
    do_time = somas[somas.team_id == chave[1]].set_index("player_id")
    jogadores = []
    for j in rot.sort_values("minutos", ascending=False).itertuples():
        pts, jogos = do_time.pts.get(j.player_id), do_time.jogos.get(j.player_id)
        media = round(float(pts / jogos), 1) if pd.notna(pts) and jogos else None
        jogadores.append({"id": int(j.player_id), "nome": j.player_name, "pts": media})
    return (elencos, taxas), jogadores


def resumo_do_time(dados, chave, sigla, campeoes_, jogadores):
    time = dados["times"].loc[chave]
    return {"temporada": chave[0], "id": int(chave[1]), "sigla": sigla, "nome": time.team_name,
            "vitorias": int(time.vitorias), "derrotas": int(time.jogos - time.vitorias),
            "campeao": chave in campeoes_, "jogadores": jogadores}


def jogo_compacto(j):
    """Só o que a tela mostra de cada jogo: placar, prorrogações, cestinhas e a cesta da vitória."""
    cesta = j["cesta_da_vitoria"]
    return {
        "pts_a": int(j["pts_a"]), "pts_b": int(j["pts_b"]), "prorrogacoes": int(j["prorrogacoes"]),
        "lideres": [{e: [n, int(v)] for e, (n, v) in lado.items()} for lado in j["lideres"]],
        "cesta": cesta and {"jogador": cesta["jogador"], "relogio": cesta["relogio"], "tipo": cesta["tipo"]},
    }


def id_do_mvp(nome, jogadores):
    return next((j["id"] for j in jogadores if j["nome"] == nome), None)


def serie_compacta(jogos, jogadores_a, jogadores_b):
    a_venceu = jogos[-1]["vitorias_a"] == 4
    mvp = mvp_da_serie(jogos, a_venceu)
    return {
        "vencedor": "a" if a_venceu else "b",
        "jogos": [jogo_compacto(j) for j in jogos],
        "mvp": {"id": id_do_mvp(mvp["jogador"], jogadores_a if a_venceu else jogadores_b), "nome": mvp["jogador"],
                "pts": mvp["pontos"], "reb": mvp["rebotes"], "ast": mvp["assistencias"]},
    }


def montar_dia(conexao, dados, campeoes_, a, b, era, semente):
    somas = {t: carregar_somas(conexao, t) for t in {a[0], b[0]}}
    elenco_a, jogadores_a = elenco_do_time(dados, a, somas[a[0]])
    elenco_b, jogadores_b = elenco_do_time(dados, b, somas[b[0]])
    ta, tb = dados["times"].loc[a], dados["times"].loc[b]
    siglas = siglas_do_confronto(ta, tb)
    jogos = narrar_serie(dados, ta, tb, era, (elenco_a, elenco_b), "neutro", siglas, seed=semente)
    return {
        "era": era, "semente": semente,
        "a": resumo_do_time(dados, a, siglas[0], campeoes_, jogadores_a),
        "b": resumo_do_time(dados, b, siglas[1], campeoes_, jogadores_b),
        "serie": serie_compacta(jogos, jogadores_a, jogadores_b),
    }


def arquivo_do_dia(numero):
    return PASTA_CONFRONTO / f"{numero:04d}.json"


def ler_dia(numero):
    arquivo = arquivo_do_dia(numero)
    return json.loads(arquivo.read_text(encoding="utf-8")) if arquivo.exists() else None


def publicados(inicio, hoje, indice):
    """Quantos dias já foram ao ar e não podem mudar (0 se o início mudou)."""
    if not indice or indice["inicio"] != inicio.isoformat():
        return 0
    return max(min((hoje - inicio).days + 1, indice["dias"]), 0)


def chaves_do_dia(dia):
    return {(dia[l]["temporada"], dia[l]["id"]) for l in ("a", "b")}


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia do confronto #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)
    indice = json.loads(ARQUIVO_INDICE.read_text(encoding="utf-8")) if ARQUIVO_INDICE.exists() else None
    mantidos = publicados(inicio, date.today(), indice)

    with conectar_leitura() as conexao:
        dados = carregar(conexao)
        campeoes_ = campeoes(montar_series(conexao))
        pool = candidatos(dados["times"], campeoes_)
        rng = random.Random(f"{SEMENTE}-{mantidos}")
        eras = ordem_das_eras(args.dias, random.Random(SEMENTE))
        historico = [chaves_do_dia(ler_dia(n)) for n in range(1, mantidos + 1)]

        def chance_de(x, y):
            return simular_confronto(dados, dados["times"].loc[x], dados["times"].loc[y], era, "neutro",
                                     n=SIMULACOES_DO_FILTRO, seed=1)["chance_a"]

        for numero in range(mantidos + 1, args.dias + 1):
            era = eras[numero - 1]
            recentes = set().union(*historico[-DIAS_SEM_REPETIR:])
            a, b = sortear_confronto(pool, rng, recentes, chance_de)
            if rng.random() < 0.5:
                a, b = b, a
            dia = montar_dia(conexao, dados, campeoes_, a, b, era, rng.randrange(2**31))
            gravar(arquivo_do_dia(numero), dia)
            historico.append(chaves_do_dia(dia))
            s = dia["serie"]
            placar = f"{sum(j['pts_a'] > j['pts_b'] for j in s['jogos'])}-{sum(j['pts_b'] > j['pts_a'] for j in s['jogos'])}"
            print(f"#{numero} {era}: {dia['a']['temporada']} {dia['a']['sigla']} x {dia['b']['temporada']} "
                  f"{dia['b']['sigla']} -> {placar}, MVP {s['mvp']['nome']}", flush=True)

    for sobra in PASTA_CONFRONTO.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": inicio.isoformat(), "dias": args.dias})
    fim = inicio + timedelta(days=args.dias - 1)
    print(f"{args.dias} confrontos de {args.inicio} a {fim} ({mantidos} já publicados mantidos)")


if __name__ == "__main__":
    principal()
