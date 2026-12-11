"""Gera o "Where Does He Rank?" dos jogos diários: pôr 10 jogadores em ordem, um de cada vez, sem saber quem vem depois.

Cada dia tem uma estatística de carreira e 10 jogadores, na ordem em que aparecem. Nunca há dois com o mesmo número.
Os jogadores são os dos jogos da quadra (scripts/diario_quadra.py): conhecidos e que estrearam de 1990 em diante.

Uso: python scripts/diario_ranking.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date

from diario_carreira import PASTA_CARREIRAS, elegivel, publicados
from diario_maior_menor import numeros, perfil_curto
from diario_quadra import geracao, ordem_das_estatisticas
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar

PASTA = PASTA_DADOS / "ranking"
ARQUIVO_INDICE = PASTA_DADOS / "ranking.json"
SEMENTE = 2043
JOGADORES = 10


def sortear(jogadores, estatistica, rng):
    """jogadores: {id: {estatistica: valor}}. Devolve 10 ids com números diferentes, na ordem em que aparecem."""
    ids = [i for i, n in jogadores.items() if estatistica in n]
    rng.shuffle(ids)
    escolhidos, vistos = [], set()
    for i in ids:
        valor = jogadores[i][estatistica]
        if valor not in vistos:
            vistos.add(valor)
            escolhidos.append(i)
        if len(escolhidos) == JOGADORES:
            return escolhidos
    raise ValueError(f"Faltam jogadores com números diferentes em {estatistica}.")


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)
    indice = json.loads(ARQUIVO_INDICE.read_text(encoding="utf-8")) if ARQUIVO_INDICE.exists() else None
    mantidos = publicados(inicio, date.today(), indice)

    candidatos = {int(a.stem): json.loads(a.read_text(encoding="utf-8")) for a in PASTA_CARREIRAS.glob("*.json")}
    candidatos = {i: d for i, d in sorted(candidatos.items())
                  if d["temporadas"] and elegivel(d) and geracao(d) is not None}
    jogadores = {i: numeros(d) for i, d in candidatos.items()}
    ordem = ordem_das_estatisticas(args.dias, random.Random(SEMENTE))
    for numero in range(mantidos + 1, args.dias + 1):
        estatistica = ordem[numero - 1]
        ids = sortear(jogadores, estatistica, random.Random(f"{SEMENTE}-{numero}"))
        gravar(PASTA / f"{numero:04d}.json", {
            "estatistica": estatistica,
            "jogadores": [{**perfil_curto(i, candidatos[i]), "valor": jogadores[i][estatistica]} for i in ids],
        })
    for sobra in PASTA.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": args.inicio, "dias": args.dias})
    print(f"{args.dias} dias a partir de {args.inicio} ({mantidos} mantidos), com {len(jogadores)} jogadores")


if __name__ == "__main__":
    principal()
