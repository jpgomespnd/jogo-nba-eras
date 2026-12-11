"""Gera o "How Close?" dos jogos diários: escolher 5 jogadores cujos totais de carreira somem perto de um alvo.

O alvo é a soma de 5 jogadores conhecidos (os do "Whose Career?" que estrearam de 1950 em diante), então sempre dá
para cravar; esse quinteto aparece no fim como exemplo. Quem joga pode usar qualquer jogador da história.

Os totais vêm de data/lideres/carreira_regular.csv (rode antes scripts/coletar_lideres.py).
Uso: python scripts/diario_alvo.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date

import pandas as pd

from coletar_lideres import PASTA as PASTA_LIDERES
from diario_carreira import PASTA_CARREIRAS, elegivel, publicados
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar

ARQUIVO_DIAS = PASTA_DADOS / "alvo.json"
ARQUIVO_TOTAIS = PASTA_DADOS / "totais.json"
SEMENTE = 2041
JOGADORES = 5
ESTATISTICAS = {"pts": "PTS", "reb": "REB", "ast": "AST", "stl": "STL", "blk": "BLK", "fg3m": "FG3M", "pf": "PF"}
PRIMEIRA_ESTREIA = 1950
# O quinteto do alvo sai de uma faixa do ranking: do meio para cima (0 = o último, 1 = o primeiro), para o alvo variar
# de bons jogadores a craques e nunca ser um número minúsculo.
FAIXA_DO_RANKING = (0.4, 0.9)
LARGURA_DA_FAIXA = 0.1


def ler_totais(tabela):
    """{id: [um total por estatística, na ordem de ESTATISTICAS]}; None onde a NBA ainda não registrava o número."""
    return {int(linha.PLAYER_ID): [None if pd.isna(v) else int(v)
                                   for v in (getattr(linha, campo) for campo in ESTATISTICAS.values())]
            for linha in tabela.itertuples()}


def conhecidos(candidatos, totais):
    return [i for i, d in sorted(candidatos.items())
            if i in totais and d["temporadas"] and elegivel(d)
            and int(d["temporadas"][0]["SEASON_ID"][:4]) >= PRIMEIRA_ESTREIA]


def sortear_quinteto(totais, ids, estatistica, rng):
    """(os 5 jogadores, a soma deles)."""
    k = list(ESTATISTICAS).index(estatistica)
    ranking = sorted((i for i in ids if totais[i][k] is not None), key=lambda i: totais[i][k])
    centro = rng.uniform(*FAIXA_DO_RANKING)
    de = int(len(ranking) * (centro - LARGURA_DA_FAIXA))
    ate = int(len(ranking) * (centro + LARGURA_DA_FAIXA))
    quinteto = rng.sample(ranking[de:ate], JOGADORES)
    return quinteto, sum(totais[i][k] for i in quinteto)


def ordem_das_estatisticas(dias, rng):
    """Estatísticas em rodízio: cada volta passa por todas, numa ordem sorteada, sem repetir em dias seguidos."""
    ordem = []
    while len(ordem) < dias:
        volta = list(ESTATISTICAS)
        rng.shuffle(volta)
        if ordem and volta[0] == ordem[-1]:
            volta.append(volta.pop(0))
        ordem += volta
    return ordem[:dias]


def montar_dias(dias, totais, ids):
    ordem = ordem_das_estatisticas(dias, random.Random(SEMENTE))
    prontos = []
    for numero, estatistica in enumerate(ordem, start=1):
        quinteto, alvo = sortear_quinteto(totais, ids, estatistica, random.Random(f"{SEMENTE}-{numero}"))
        prontos.append({"estatistica": estatistica, "alvo": alvo, "exemplo": quinteto})
    return prontos


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)
    antes = json.loads(ARQUIVO_DIAS.read_text(encoding="utf-8")) if ARQUIVO_DIAS.exists() else None
    indice = antes and {"inicio": antes["inicio"], "dias": len(antes["dias"])}
    mantidos = publicados(inicio, date.today(), indice)

    totais = ler_totais(pd.read_csv(PASTA_LIDERES / "carreira_regular.csv"))
    candidatos = {int(a.stem): json.loads(a.read_text(encoding="utf-8")) for a in PASTA_CARREIRAS.glob("*.json")}
    ids = conhecidos(candidatos, totais)
    dias = montar_dias(args.dias, totais, ids)
    if mantidos:
        dias[:mantidos] = antes["dias"][:mantidos]
    gravar(ARQUIVO_DIAS, {"inicio": args.inicio, "dias": dias})
    gravar(ARQUIVO_TOTAIS, {"estatisticas": list(ESTATISTICAS), "jogadores": totais, "conhecidos": ids})
    print(f"{args.dias} dias a partir de {args.inicio} ({mantidos} mantidos); {len(totais)} jogadores para escolher, "
          f"{len(ids)} nos alvos")


if __name__ == "__main__":
    principal()
