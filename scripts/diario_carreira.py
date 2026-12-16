"""Gera o "Whose Career?" dos jogos diários: a tabela de carreira de um jogador, temporada por temporada, com os
times à mostra e o nome escondido. Cada erro abre uma dica (posição, faculdade ou país, recorde de pontos, prêmios, iniciais).

Os dados vêm da NBA (scripts/coletar_carreiras.py, em data/carreiras/), da história toda.

Uso: python scripts/diario_carreira.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from collections import Counter
from datetime import date, timedelta

from banco import RAIZ_DO_PROJETO, conectar_leitura
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar, iniciais
from pistas_carreira import completar as completar_pistas

PASTA_CARREIRAS = RAIZ_DO_PROJETO / "data" / "carreiras"
PASTA_CARREIRA = PASTA_DADOS / "carreira"
ARQUIVO_INDICE = PASTA_DADOS / "carreira.json"
SEMENTE = 2029
TEMPORADAS_MINIMAS = 5

# Pontos mínimos na carreira, pela década do draft (ou da estreia, para quem não foi draftado): quanto mais antigo,
# mais famoso o jogador precisa ser para ser justo. [ano a partir do qual vale, pontos].
CORTES = [(2000, 5000), (1990, 6500), (1980, 8500), (0, 12000)]

# Prêmios que viram dica, na ordem em que aparecem (descrição da NBA -> chave do texto).
PREMIOS = {
    "NBA Most Valuable Player": "mvp",
    "NBA Finals Most Valuable Player": "mvp_finais",
    "NBA Champion": "titulos",
    "NBA All-Star": "all_star",
    "All-NBA": "all_nba",
    "NBA Defensive Player of the Year": "dpoy",
    "NBA Rookie of the Year": "calouro",
    "NBA Sixth Man of the Year": "sexto_homem",
    "NBA Most Improved Player": "evolucao",
}


def por_jogo(total, jogos):
    if total is None or not jogos:
        return None
    return round(total / jogos, 1)


def linhas(temporadas):
    """Uma linha por temporada. Quem foi trocado tem uma linha "TOT" com a soma: vale ela, com os times em ordem."""
    por_temporada = {}
    for t in temporadas:
        por_temporada.setdefault(t["SEASON_ID"], []).append(t)
    resultado = []
    for temporada, partes in por_temporada.items():
        total = next((p for p in partes if p["TEAM_ABBREVIATION"] == "TOT"), partes[0])
        times = [p["TEAM_ABBREVIATION"] for p in partes if p["TEAM_ABBREVIATION"] != "TOT"]
        jogos = total["GP"]
        idade = total["PLAYER_AGE"]
        resultado.append({
            "temporada": temporada, "idade": int(idade) if idade is not None else None, "times": times,
            "jogos": jogos, "min": por_jogo(total["MIN"], jogos), "pts": por_jogo(total["PTS"], jogos),
            "reb": por_jogo(total["REB"], jogos), "ast": por_jogo(total["AST"], jogos),
        })
    return resultado


def draft(perfil):
    ano = perfil.get("DRAFT_YEAR")
    if not ano or not str(ano).isdigit():
        return None  # "Undrafted"
    rodada, escolha = perfil.get("DRAFT_ROUND"), perfil.get("DRAFT_NUMBER")
    return {"ano": int(ano), "rodada": int(rodada) if str(rodada).isdigit() else None,
            "escolha": int(escolha) if str(escolha).isdigit() else None}


def premios(lista):
    contagem = Counter(p["DESCRIPTION"] for p in lista)
    return {chave: contagem[descricao] for descricao, chave in PREMIOS.items() if contagem[descricao]}


def desafio(player_id, dados):
    perfil = dados["perfil"]
    return {
        "jogador": player_id,
        "linhas": linhas(dados["temporadas"]),
        "pistas": {
            "posicao": perfil.get("POSITION") or None,
            "draft": draft(perfil),
            "escola": perfil.get("SCHOOL") or None,
            "pais": perfil.get("COUNTRY") or None,
            "premios": premios(dados["premios"]),
            "iniciais": iniciais(perfil["DISPLAY_FIRST_LAST"]),
        },
        "camisa": perfil.get("JERSEY") or None,
        "time_atual": dados["temporadas"][-1]["TEAM_ID"] if dados["temporadas"] else None,
    }


def total_de_pontos(temporadas):
    """Soma da carreira: nas temporadas com troca, conta só a linha "TOT" (a soma dos times)."""
    return sum(t["PTS"] or 0 for t in temporadas if t["TEAM_ABBREVIATION"] == "TOT"
               or sum(1 for u in temporadas if u["SEASON_ID"] == t["SEASON_ID"]) == 1)


def ano_de_entrada(dados):
    """Ano do draft; para quem não foi draftado, o ano em que começou a primeira temporada."""
    escolha = draft(dados["perfil"])
    return escolha["ano"] if escolha else int(dados["temporadas"][0]["SEASON_ID"][:4])


def pontos_minimos(ano):
    return next(pontos for inicio, pontos in CORTES if ano >= inicio)


def elegivel(dados):
    temporadas = dados["temporadas"]
    if len({t["SEASON_ID"] for t in temporadas}) < TEMPORADAS_MINIMAS:
        return False
    return total_de_pontos(temporadas) >= pontos_minimos(ano_de_entrada(dados))


def decada_de_estreia(dados):
    return int(dados["temporadas"][0]["SEASON_ID"][:3]) if dados["temporadas"] else None


# Só carreiras que começaram a partir de 1970-71: o banco não tem os jogos de antes, e a pista do recorde de
# pontos num jogo ficaria pela metade.
PRIMEIRA_DECADA = 197


def escolher(candidatos, dias, rng, usados=()):
    """candidatos: {player_id: dados}. Sem repetir; as décadas de estreia se revezam enquanto houver de cada uma."""
    por_decada = {}
    for player_id, dados in candidatos.items():
        if player_id in usados or not elegivel(dados) or decada_de_estreia(dados) < PRIMEIRA_DECADA:
            continue
        por_decada.setdefault(decada_de_estreia(dados), []).append(player_id)
    for grupo in por_decada.values():
        rng.shuffle(grupo)
    escolhidos = []
    while len(escolhidos) < dias:
        decadas = [d for d, grupo in por_decada.items() if grupo]
        if not decadas:
            raise ValueError(f"Faltaram jogadores: só há {len(escolhidos)} para {dias} dias.")
        rng.shuffle(decadas)
        for d in decadas:
            if len(escolhidos) < dias:
                escolhidos.append(por_decada[d].pop())
    return escolhidos


def arquivo_do_dia(numero):
    return PASTA_CARREIRA / f"{numero:04d}.json"


def publicados(inicio, hoje, indice):
    if not indice or indice["inicio"] != inicio.isoformat():
        return 0
    return max(min((hoje - inicio).days + 1, indice["dias"]), 0)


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
    usados = [json.loads(arquivo_do_dia(n).read_text(encoding="utf-8"))["jogador"] for n in range(1, mantidos + 1)]
    novos = escolher(candidatos, args.dias - mantidos, random.Random(f"{SEMENTE}-{mantidos}"), usados)
    novos = [desafio(player_id, candidatos[player_id]) for player_id in novos]
    with conectar_leitura() as conexao:
        completar_pistas(novos, conexao)  # recorde de pontos num jogo
    for numero, novo in enumerate(novos, start=mantidos + 1):
        gravar(arquivo_do_dia(numero), novo)
    for sobra in PASTA_CARREIRA.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": inicio.isoformat(), "dias": args.dias})
    fim = inicio + timedelta(days=args.dias - 1)
    print(f"{args.dias} carreiras de {args.inicio} a {fim} ({mantidos} mantidas); {len(candidatos)} candidatos")


if __name__ == "__main__":
    principal()
