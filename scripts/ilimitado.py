"""Gera os dados do modo ilimitado dos jogos, em front/src/diarios/dados/ilimitado/. O sorteio é feito no navegador.

- "Whose Career?" e "Quem fez essa linha?": os desafios que não estão nos jogos diários já gerados.
- Higher or Lower, Which Way? e Can You Nail It?: todos os jogadores com carreira coletada e os números de cada um (nada vem pronto).
- Top 100: listas da liga de 2000-01 em diante, fora as que já estão nos diários.

Uso: python scripts/ilimitado.py
Rode depois dos scripts dos jogos diários, porque é o que eles usam que fica de fora.
"""

import json
import random

import pandas as pd

from banco import conectar_leitura
from diario_carreira import PASTA_CARREIRA, PASTA_CARREIRAS, desafio as desafio_de_carreira, elegivel
from diario_maior_menor import numeros, perfil_curto
from diario_quadra import geracao
from diario_top100 import PASTA_TOP100, chave, top
from diarios import ARQUIVO_QUEM_FEZ, PASTA_DADOS, carregar, desafio as desafio_de_linha, gravar, medias_da_temporada
from pistas_carreira import completar as completar_recordes
from pistas_quem_fez import completar as completar_pistas

PASTA = PASTA_DADOS / "ilimitado"
SEMENTE = 2033
LINHAS = 1500
LINHAS_POR_JOGADOR = 8

# Top 100: só basquete recente, que quem joga hoje acompanhou.
PRIMEIRA_TEMPORADA = "2000-01"
ULTIMA_TEMPORADA = "2025-26"
DECADAS = {"2000": ("2000-01", "2009-10"), "2010": ("2010-11", "2019-20"), "2020": ("2020-21", "2029-30")}
NA_TEMPORADA = ["pts", "reb", "ast", "fg3m"]
# Os totais de pontos, rebotes e assistências de cada temporada já estão nos diários; aqui entram também as médias.
MEDIAS_NA_TEMPORADA = ["pts", "reb", "ast"]
JOGOS_PARA_A_MEDIA = 50
TAMANHO_DA_LISTA = 100
EM_VARIAS_TEMPORADAS = ["pts", "reb", "ast", "stl", "blk", "fg3m", "ftm", "jogos"]

SQL_TOTAIS = """
SELECT pg.player_id, pg.player_name, g.season, g.season_type,
       SUM(pg.pts) AS pts, SUM(pg.reb) AS reb, SUM(pg.ast) AS ast, SUM(pg.stl) AS stl, SUM(pg.blk) AS blk,
       SUM(pg.fg3m) AS fg3m, SUM(pg.ftm) AS ftm, SUM(pg.minutes IS NULL OR pg.minutes > 0) AS jogos
FROM player_games pg JOIN games g ON g.game_id = pg.game_id
WHERE g.season BETWEEN ? AND ?
GROUP BY pg.player_id, g.season, g.season_type
"""


def ler(arquivo):
    return json.loads(arquivo.read_text(encoding="utf-8"))


def carreiras_livres(candidatos, usados):
    return [desafio_de_carreira(i, d) for i, d in sorted(candidatos.items())
            if i not in usados and d["temporadas"] and elegivel(d)]


def linhas_livres(atuacoes, usados, rng, total=LINHAS, por_jogador=LINHAS_POR_JOGADOR):
    """Atuações fora de usados, no máximo por_jogador de cada um (senão os maiores cestinhas tomam conta)."""
    livres = [a for _, a in atuacoes.iterrows() if (a.game_date, int(a.player_id)) not in usados]
    rng.shuffle(livres)
    contagem, escolhidas = {}, []
    for a in livres:
        if len(escolhidas) == total:
            break
        if contagem.get(a.player_id, 0) < por_jogador:
            contagem[a.player_id] = contagem.get(a.player_id, 0) + 1
            escolhidas.append(a)
    return escolhidas


def jogadores_do_maior_menor(candidatos):
    """Com a geração de quem também pode sair nos jogos da quadra (os jogadores mais conhecidos)."""
    jogadores = []
    for i, d in sorted(candidatos.items()):
        if d["temporadas"]:
            da_quadra = geracao(d) if elegivel(d) else None
            jogadores.append({**perfil_curto(i, d), "numeros": numeros(d),
                              **({} if da_quadra is None else {"geracao": da_quadra})})
    return jogadores


def top_de_medias(tabela, estat):
    """Como top, com a média por jogo (1 casa) de quem jogou JOGOS_PARA_A_MEDIA ou mais."""
    tabela = tabela[tabela.jogos >= JOGOS_PARA_A_MEDIA]
    tabela = tabela.assign(media=tabela[estat] / tabela.jogos)
    tabela = tabela.sort_values(["media", "player_name"], ascending=[False, True]).head(TAMANHO_DA_LISTA)
    if len(tabela) < TAMANHO_DA_LISTA:
        return None
    return [[int(i), n, round(float(v), 1)] for i, n, v in zip(tabela.player_id, tabela.player_name, tabela.media)]


def listas_recentes(totais):
    """Listas da liga (nunca de um time só): temporadas, décadas, tudo desde 2000-01 e quem ainda está jogando."""
    ultima = totais.season.max()

    def somar(tabela):
        estatisticas = {e: (e, "sum") for e in EM_VARIAS_TEMPORADAS}
        return tabela.groupby("player_id").agg(player_name=("player_name", "last"), **estatisticas).reset_index()

    listas = []

    def acrescentar(tabela, estatisticas, **campos):
        somada = somar(tabela)
        for estat in estatisticas:
            lista = top(somada, estat)
            if lista:
                listas.append({**campos, "estatistica": estat, "lista": lista})

    regular = totais[totais.season_type == "regular"]
    for temporada, tabela in regular.groupby("season"):
        acrescentar(tabela, NA_TEMPORADA, tipo="temporada", temporada=temporada)
        somada = somar(tabela)
        for estat in MEDIAS_NA_TEMPORADA:
            lista = top_de_medias(somada, estat)
            if lista:
                listas.append({"tipo": "media", "temporada": temporada, "jogos": JOGOS_PARA_A_MEDIA,
                               "estatistica": estat, "lista": lista})
    for fase in ("regular", "playoffs"):
        da_fase = totais[totais.season_type == fase]
        for decada, (de, ate) in DECADAS.items():
            acrescentar(da_fase[da_fase.season.between(de, ate)], EM_VARIAS_TEMPORADAS, tipo="decada", fase=fase,
                        decada=decada, de=de, ate=min(ate, ultima))
        acrescentar(da_fase, EM_VARIAS_TEMPORADAS, tipo="seculo", fase=fase, de=PRIMEIRA_TEMPORADA)
    na_ativa = set(regular[regular.season == ultima].player_id)
    acrescentar(regular[regular.player_id.isin(na_ativa)], EM_VARIAS_TEMPORADAS, tipo="ativos", fase="regular",
                temporada=ultima)
    return listas


def principal():
    rng = random.Random(SEMENTE)
    candidatos = {int(a.stem): ler(a) for a in PASTA_CARREIRAS.glob("*.json")}
    carreiras = carreiras_livres(candidatos, {ler(a)["jogador"] for a in PASTA_CARREIRA.glob("*.json")})
    with conectar_leitura() as conexao:
        completar_recordes(carreiras, conexao)
    gravar(PASTA / "carreira.json", carreiras)
    jogadores = jogadores_do_maior_menor(candidatos)
    gravar(PASTA / "maior-menor.json", jogadores)

    usadas = {(d["pistas"]["data"], d["jogador"]) for d in ler(ARQUIVO_QUEM_FEZ)["desafios"]}
    with conectar_leitura() as conexao:
        atuacoes, _ = carregar(conexao)
        linhas = linhas_livres(atuacoes, usadas, rng)
        medias = medias_da_temporada(conexao, linhas)
        totais = pd.read_sql(SQL_TOTAIS, conexao, params=(PRIMEIRA_TEMPORADA, ULTIMA_TEMPORADA))
    quem_fez = [desafio_de_linha(a, medias) for a in linhas]
    completar_pistas(quem_fez)
    gravar(PASTA / "quem-fez.json", quem_fez)

    nos_diarios = {chave(ler(a)) for a in PASTA_TOP100.glob("*.json")}
    listas = [l for l in listas_recentes(totais) if chave(l) not in nos_diarios]
    # O nome de cada jogador já está na lista da busca (jogadores.json): aqui vão só o id e o valor.
    gravar(PASTA / "top100.json", [{**l, "lista": [[i, v] for i, _, v in l["lista"]]} for l in listas])
    tipos = pd.Series([l["tipo"] for l in listas]).value_counts().to_dict()
    print(f"{len(carreiras)} carreiras; {len(linhas)} linhas; {len(jogadores)} jogadores no Higher or Lower; "
          f"{len(listas)} listas do Top 100 ({tipos})")


if __name__ == "__main__":
    principal()
