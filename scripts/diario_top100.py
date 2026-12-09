"""Gera o "Top 100" dos jogos diários: uma lista real de 100 jogadores por dia, e quem joga tenta lembrar os nomes.

Três tipos de lista:
- carreira, na história toda (totais oficiais da NBA desde 1946-47, de scripts/coletar_lideres.py), na temporada
  regular ou nos playoffs;
- por franquia, na temporada regular desde 1970-71 (o banco);
- uma temporada, totais da temporada regular (o banco).

Uso: python scripts/diario_top100.py [--inicio 2026-12-08] [--dias 365]
Rode antes scripts/coletar_lideres.py. Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta

import pandas as pd

from banco import RAIZ_DO_PROJETO, conectar_leitura
from diarios import ARQUIVO_JOGADORES, DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar, juntar_jogadores
from temporadas import nome_temporada

PASTA_LIDERES = RAIZ_DO_PROJETO / "data" / "lideres"
PASTA_TOP100 = PASTA_DADOS / "top100"
ARQUIVO_INDICE = PASTA_DADOS / "top100.json"
TAMANHO = 100
SEMENTE = 2028

# Estatísticas de carreira (colunas da NBA) e a primeira temporada em que a NBA registrou cada uma.
CARREIRA = {"pts": ("PTS", None), "reb": ("REB", None), "ast": ("AST", None), "jogos": ("GP", None),
            "fgm": ("FGM", None), "ftm": ("FTM", None), "stl": ("STL", "1973-74"), "blk": ("BLK", "1973-74"),
            "fg3m": ("FG3M", "1979-80")}
# Por franquia e por temporada (o banco): a linha de 3 só existe desde 1979-80.
FRANQUIA = ["pts", "reb", "ast", "jogos", "fg3m"]
TEMPORADA = ["pts", "reb", "ast", "fg3m"]
INICIO_DE_3 = "1979-80"
# Numa temporada só, a bola de 3 rende uma lista de 100 a partir da linha mais curta (antes, o 100º tinha 2 ou 3).
INICIO_DE_3_NA_TEMPORADA = "1994-95"

SQL_TOTAIS = """
SELECT pg.player_id, pg.player_name, pg.team_id, g.season,
       SUM(pg.pts) AS pts, SUM(pg.reb) AS reb, SUM(pg.ast) AS ast, SUM(pg.fg3m) AS fg3m,
       SUM(pg.minutes IS NULL OR pg.minutes > 0) AS jogos
FROM player_games pg JOIN games g ON g.game_id = pg.game_id
WHERE g.season_type = 'regular'
GROUP BY pg.player_id, pg.team_id, g.season
"""
SQL_FRANQUIAS = """
SELECT tg.team_id, tg.team_name, tg.team_abbreviation
FROM team_games tg JOIN games g ON g.game_id = tg.game_id
GROUP BY tg.team_id HAVING g.game_date = MAX(g.game_date)
"""


def top(tabela, coluna, id_="player_id", nome="player_name"):
    """Os TAMANHO maiores (empates pelo nome), como [[id, nome, valor]]; None se não houver TAMANHO com valor."""
    tabela = tabela[tabela[coluna] > 0].sort_values([coluna, nome], ascending=[False, True]).head(TAMANHO)
    if len(tabela) < TAMANHO:
        return None
    return [[int(i), n, int(v)] for i, n, v in zip(tabela[id_], tabela[nome], tabela[coluna])]


def listas_de_carreira(carreiras):
    """carreiras: {"regular": tabela, "playoffs": tabela} da NBA."""
    listas = []
    for tipo, tabela in carreiras.items():
        for estat, (coluna, desde) in CARREIRA.items():
            lista = top(tabela.fillna({coluna: 0}), coluna, "PLAYER_ID", "PLAYER_NAME")
            if lista:
                listas.append({"tipo": "carreira", "fase": tipo, "estatistica": estat, "desde": desde, "lista": lista})
    return listas


def listas_de_franquia(totais, franquias):
    por_franquia = totais.groupby(["team_id", "player_id"]).agg(
        player_name=("player_name", "last"), pts=("pts", "sum"), reb=("reb", "sum"), ast=("ast", "sum"),
        fg3m=("fg3m", "sum"), jogos=("jogos", "sum")).reset_index()
    listas = []
    for franquia in franquias.itertuples():
        do_time = por_franquia[por_franquia.team_id == franquia.team_id]
        for estat in FRANQUIA:
            lista = top(do_time, estat)
            if lista:
                listas.append({"tipo": "franquia", "estatistica": estat,
                               "desde": INICIO_DE_3 if estat == "fg3m" else None,
                               "time": {"nome": franquia.team_name, "sigla": franquia.team_abbreviation},
                               "lista": lista})
    return listas


def listas_de_temporada(totais):
    # Quem foi trocado soma os times da temporada.
    por_temporada = totais.groupby(["season", "player_id"]).agg(
        player_name=("player_name", "last"), pts=("pts", "sum"), reb=("reb", "sum"), ast=("ast", "sum"),
        fg3m=("fg3m", "sum")).reset_index()
    listas = []
    for temporada, da_temporada in por_temporada.groupby("season"):
        for estat in TEMPORADA:
            if estat == "fg3m" and temporada < INICIO_DE_3_NA_TEMPORADA:
                continue
            lista = top(da_temporada, estat)
            if lista:
                listas.append({"tipo": "temporada", "estatistica": estat, "temporada": temporada, "lista": lista})
    return listas


def chave(lista):
    """Identidade de uma lista, para não repetir a mesma em dois dias."""
    return (lista["tipo"], lista.get("fase"), lista["estatistica"], (lista.get("time") or {}).get("nome"),
            lista.get("temporada"))


def escolher(listas, dias, rng, usadas=()):
    """dias listas sem repetir as usadas; os três tipos se alternam em rodízio sorteado enquanto houver de cada."""
    usadas = set(usadas)
    por_tipo = {}
    for lista in listas:
        if chave(lista) not in usadas:
            por_tipo.setdefault(lista["tipo"], []).append(lista)
    for grupo in por_tipo.values():
        rng.shuffle(grupo)
    escolhidas = []
    while len(escolhidas) < dias:
        tipos = [t for t, grupo in por_tipo.items() if grupo]
        if not tipos:
            raise ValueError(f"Faltaram listas: só há {len(escolhidas)} para {dias} dias.")
        rng.shuffle(tipos)
        for tipo in tipos:
            if len(escolhidas) < dias:
                escolhidas.append(por_tipo[tipo].pop())
    return escolhidas


def jogadores_da_historia(tabela):
    """A lista de todos os jogadores da NBA no formato da busca: [id, nome, primeira, última temporada]."""
    return [[int(j.PERSON_ID), j.DISPLAY_FIRST_LAST, nome_temporada(int(j.FROM_YEAR)), nome_temporada(int(j.TO_YEAR))]
            for j in tabela.dropna().itertuples()]


def arquivo_do_dia(numero):
    return PASTA_TOP100 / f"{numero:04d}.json"


def publicados(inicio, hoje, indice):
    if not indice or indice["inicio"] != inicio.isoformat():
        return 0
    return max(min((hoje - inicio).days + 1, indice["dias"]), 0)


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia do Top 100 #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    if not (PASTA_LIDERES / "carreira_regular.csv").exists():
        parser.error("Faltam os totais de carreira: rode antes scripts/coletar_lideres.py")
    inicio = date.fromisoformat(args.inicio)
    indice = json.loads(ARQUIVO_INDICE.read_text(encoding="utf-8")) if ARQUIVO_INDICE.exists() else None
    mantidos = publicados(inicio, date.today(), indice)

    carreiras = {t: pd.read_csv(PASTA_LIDERES / f"carreira_{t}.csv") for t in ("regular", "playoffs")}
    with conectar_leitura() as conexao:
        totais = pd.read_sql(SQL_TOTAIS, conexao)
        franquias = pd.read_sql(SQL_FRANQUIAS, conexao)
    listas = listas_de_carreira(carreiras) + listas_de_franquia(totais, franquias) + listas_de_temporada(totais)

    usadas = [chave(json.loads(arquivo_do_dia(n).read_text(encoding="utf-8"))) for n in range(1, mantidos + 1)]
    novas = escolher(listas, args.dias - mantidos, random.Random(f"{SEMENTE}-{mantidos}"), usadas)
    for numero, lista in enumerate(novas, start=mantidos + 1):
        gravar(arquivo_do_dia(numero), lista)
    for sobra in PASTA_TOP100.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": inicio.isoformat(), "dias": args.dias})

    # A busca passa a ter todos os jogadores da história, não só os do banco.
    historia = jogadores_da_historia(pd.read_csv(PASTA_LIDERES / "jogadores.csv"))
    existentes = json.loads(ARQUIVO_JOGADORES.read_text(encoding="utf-8"))
    busca = juntar_jogadores(existentes, historia)
    gravar(ARQUIVO_JOGADORES, busca)

    contagem = pd.Series([l["tipo"] for l in novas]).value_counts().to_dict()
    fim = inicio + timedelta(days=args.dias - 1)
    print(f"{args.dias} listas de {args.inicio} a {fim} ({mantidos} mantidas; novas por tipo: {contagem}); "
          f"{len(listas)} listas possíveis; {len(busca)} jogadores na busca")


if __name__ == "__main__":
    principal()
