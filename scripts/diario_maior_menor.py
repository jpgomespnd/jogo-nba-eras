"""Gera o "Higher or Lower" dos jogos diários: 10 rodadas, cada uma com uma estatística de carreira diferente.

Em cada rodada aparecem dois jogadores: o da esquerda com o número à mostra e o da direita escondido; quem joga diz se
o da direita tem mais ou menos. Depois, o da direita passa para a esquerda e entra um novo. Os pares têm números
próximos (para não ficar óbvio) e nunca empatam no número que aparece na tela.

Os jogadores são os mesmos do "Whose Career?" (data/carreiras/, com os cortes de pontos por década do draft).
Uso: python scripts/diario_maior_menor.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta

from diario_carreira import PASTA_CARREIRAS, elegivel, publicados
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar

PASTA = PASTA_DADOS / "maior-menor"
ARQUIVO_INDICE = PASTA_DADOS / "maior-menor.json"
SEMENTE = 2031
RODADAS = 10
# Os dois números de um par precisam ficar a até esta proporção um do outro (0.7 = o menor é pelo menos 70% do maior).
PROXIMIDADE = 0.7
TENTATIVAS = 200

# Estatísticas de carreira (temporada regular). "desde": só entram jogadores que estrearam a partir dessa temporada,
# porque antes a NBA não registrava o número. "minimo": tentativas mínimas para os percentuais.
ESTATISTICAS = {
    "pts": {"tipo": "total", "campo": "PTS"},
    "reb": {"tipo": "total", "campo": "REB", "desde": "1950-51"},
    "ast": {"tipo": "total", "campo": "AST"},
    "jogos": {"tipo": "total", "campo": "GP"},
    "pts_pj": {"tipo": "media", "campo": "PTS"},
    "reb_pj": {"tipo": "media", "campo": "REB", "desde": "1950-51"},
    "ast_pj": {"tipo": "media", "campo": "AST"},
    "stl_pj": {"tipo": "media", "campo": "STL", "desde": "1973-74"},
    "blk_pj": {"tipo": "media", "campo": "BLK", "desde": "1973-74"},
    "fg3m": {"tipo": "total", "campo": "FG3M", "desde": "1979-80"},
    "fg3_pct": {"tipo": "pct", "campo": "FG3M", "tentativas": "FG3A", "minimo": 500, "desde": "1979-80"},
    "ft_pct": {"tipo": "pct", "campo": "FTM", "tentativas": "FTA", "minimo": 1000},
}


def temporadas_da_carreira(temporadas):
    """Uma linha por temporada: nas temporadas com troca, só a linha "TOT" (a soma dos times)."""
    por_temporada = {}
    for t in temporadas:
        if t["TEAM_ABBREVIATION"] == "TOT" or t["SEASON_ID"] not in por_temporada:
            por_temporada[t["SEASON_ID"]] = t
    return list(por_temporada.values())


def soma(temporadas, campo):
    valores = [t.get(campo) for t in temporadas]
    return None if any(v is None for v in valores) else sum(valores)


def valor(temporadas, estatistica):
    """Número da carreira para a estatística, já arredondado como aparece na tela (None se não dá para calcular)."""
    regra = ESTATISTICAS[estatistica]
    if regra.get("desde") and temporadas[0]["SEASON_ID"] < regra["desde"]:
        return None
    total = soma(temporadas, regra["campo"])
    if total is None:
        return None
    if regra["tipo"] == "total":
        return total
    if regra["tipo"] == "media":
        jogos = soma(temporadas, "GP")
        return round(total / jogos, 1) if jogos else None
    tentativas = soma(temporadas, regra["tentativas"])
    if not tentativas or tentativas < regra["minimo"]:
        return None
    return round(100 * total / tentativas, 1)


def numeros(dados):
    temporadas = temporadas_da_carreira(dados["temporadas"])
    return {e: v for e in ESTATISTICAS if (v := valor(temporadas, e)) is not None}


def perto(a, b):
    return a != b and min(a, b) / max(a, b) >= PROXIMIDADE


def montar_dia(jogadores, rng):
    """jogadores: {id: {estatistica: valor}}. Devolve (ids, estatisticas): 11 jogadores e 10 estatísticas, sem
    repetir ninguém nem estatística; em cada rodada i, o par é (ids[i], ids[i + 1])."""
    for _ in range(TENTATIVAS):
        estatisticas = rng.sample(list(ESTATISTICAS), RODADAS)
        com_a_primeira = [i for i, n in jogadores.items() if estatisticas[0] in n]
        if not com_a_primeira:
            continue
        ids = [rng.choice(com_a_primeira)]
        for estatistica in estatisticas:
            a = jogadores[ids[-1]].get(estatistica)
            if a is None:
                break
            opcoes = [i for i, n in jogadores.items()
                      if i not in ids and estatistica in n and perto(a, n[estatistica])]
            if not opcoes:
                break
            ids.append(rng.choice(opcoes))
        else:
            return ids, estatisticas
    raise ValueError("Não deu para montar um dia com pares próximos; afrouxe PROXIMIDADE.")


def perfil_curto(player_id, dados):
    perfil = dados["perfil"]
    ultima = dados["temporadas"][-1]
    return {"id": player_id, "nome": perfil["DISPLAY_FIRST_LAST"], "camisa": perfil.get("JERSEY") or None,
            "time": ultima["TEAM_ID"], "temporada": ultima["SEASON_ID"]}


def desafio(ids, estatisticas, candidatos, jogadores):
    return {
        "jogadores": [perfil_curto(i, candidatos[i]) for i in ids],
        "rodadas": [{"estatistica": e, "a": jogadores[ids[k]][e], "b": jogadores[ids[k + 1]][e]}
                    for k, e in enumerate(estatisticas)],
    }


def arquivo_do_dia(numero):
    return PASTA / f"{numero:04d}.json"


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
    candidatos = {i: d for i, d in candidatos.items() if d["temporadas"] and elegivel(d)}
    jogadores = {i: numeros(d) for i, d in candidatos.items()}
    rng = random.Random(f"{SEMENTE}-{mantidos}")
    for numero in range(mantidos + 1, args.dias + 1):
        ids, estatisticas = montar_dia(jogadores, rng)
        gravar(arquivo_do_dia(numero), desafio(ids, estatisticas, candidatos, jogadores))
    for sobra in PASTA.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": inicio.isoformat(), "dias": args.dias})
    fim = inicio + timedelta(days=args.dias - 1)
    print(f"{args.dias} dias de {args.inicio} a {fim} ({mantidos} mantidos); {len(candidatos)} jogadores")


if __name__ == "__main__":
    principal()
