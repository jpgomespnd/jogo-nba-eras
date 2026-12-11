"""Gera o "Can You Connect Them?" dos jogos diários: ir de um jogador a outro passando por companheiros de time.

Companheiros são os que jogaram pelo mesmo time na mesma partida (banco, de 1970-71 em diante). A temporada atual, que
ainda não está no banco, vem das carreiras coletadas (data/carreiras/): mesmo time na mesma temporada.

As duas pontas são jogadores de destaque que estrearam de 1990 em diante. O caminho mais curto tem de 1 a 3 jogadores
no meio, e sempre existe um desse tamanho só com jogadores conhecidos: é o que aparece no fim.

Uso: python scripts/diario_conectar.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from collections import defaultdict
from datetime import date
from itertools import combinations

from banco import conectar_leitura
from diario_carreira import PASTA_CARREIRAS, elegivel, publicados, total_de_pontos
from diario_quadra import geracao
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar

ARQUIVO_DIAS = PASTA_DADOS / "conectar.json"
ARQUIVO_COMPANHEIROS = PASTA_DADOS / "companheiros.json"
ARQUIVO_ILIMITADO = PASTA_DADOS / "ilimitado" / "conectar.json"
SEMENTE = 2053
ILIMITADOS = 600
# Quantos jogadores no meio do caminho mais curto, e com que frequência.
NO_MEIO = [1, 2, 3]
PESOS = [35, 55, 10]
# Destaque: já foi All-Star ou passou destes pontos na carreira.
PONTOS_DE_DESTAQUE = 12000
# Uma ponta não volta nos próximos dias.
DESCANSO = 20

SQL_PARTIDAS = """
SELECT g.season, pg.team_id, pg.game_id, pg.player_id
FROM player_games pg JOIN games g ON g.game_id = pg.game_id
WHERE pg.minutes IS NULL OR pg.minutes > 0
ORDER BY g.season, pg.team_id, pg.game_id
"""


def elencos_do_banco(linhas):
    """{(temporada, time): {"jogadores": set, "pares": set de (menor id, maior id) que jogaram juntos}}."""
    partidas = defaultdict(set)
    for temporada, time, jogo, jogador in linhas:
        partidas[temporada, time, jogo].add(jogador)
    elencos = defaultdict(lambda: {"jogadores": set(), "pares": set()})
    for (temporada, time, _), jogadores in partidas.items():
        elenco = elencos[temporada, time]
        elenco["jogadores"] |= jogadores
        elenco["pares"].update(combinations(sorted(jogadores), 2))
    return dict(elencos)


def elencos_das_carreiras(candidatos, depois_de):
    """As temporadas mais novas que depois_de, que o banco ainda não tem: quem está no mesmo time jogou junto."""
    times = defaultdict(set)
    for jogador, dados in candidatos.items():
        for t in dados["temporadas"]:
            if t["SEASON_ID"] > depois_de and t["TEAM_ABBREVIATION"] != "TOT" and t["GP"]:
                times[t["SEASON_ID"], t["TEAM_ID"]].add(jogador)
    return {chave: {"jogadores": ids, "pares": set(combinations(sorted(ids), 2))} for chave, ids in times.items()}


def grafo(elencos):
    vizinhos = defaultdict(set)
    for elenco in elencos.values():
        for a, b in elenco["pares"]:
            vizinhos[a].add(b)
            vizinhos[b].add(a)
    return vizinhos


def caminho_mais_curto(vizinhos, de, para, permitidos=None, rng=None, limite=5):
    """Um dos caminhos mais curtos (sorteado, com rng), ou None. permitidos: por quem se pode passar no meio."""
    vindo = {de: []}
    camada = [de]
    for _ in range(limite):
        proxima = defaultdict(list)
        for jogador in camada:
            for outro in vizinhos[jogador]:
                if outro not in vindo and (permitidos is None or outro == para or outro in permitidos):
                    proxima[outro].append(jogador)
        if not proxima:
            return None
        vindo.update(proxima)
        if para in proxima:
            break
        camada = list(proxima)
    else:
        return None
    caminho = [para]
    while caminho[-1] != de:
        anteriores = sorted(vindo[caminho[-1]])
        caminho.append(rng.choice(anteriores) if rng else anteriores[0])
    return caminho[::-1]


def distancias(vizinhos, de, permitidos=None):
    """{jogador: passos a partir de "de"}. permitidos: por quem se pode passar."""
    passos, camada, n = {de: 0}, {de}, 0
    while camada:
        n += 1
        camada = set().union(*(vizinhos[j] for j in camada)) - passos.keys()
        if permitidos is not None:
            camada &= permitidos
        passos.update(dict.fromkeys(camada, n))
    return passos


def duplas_possiveis(vizinhos, destaques, conhecidos):
    """{quantos no meio: [(de, para)]}, só com as duplas em que o caminho mais curto também existe entre conhecidos."""
    duplas = {meio: [] for meio in NO_MEIO}
    for de in sorted(destaques):
        todos, famosos = distancias(vizinhos, de), distancias(vizinhos, de, conhecidos)
        for para in sorted(destaques):
            meio = todos.get(para, 0) - 1
            if meio in duplas and famosos.get(para) == todos[para]:
                duplas[meio].append((de, para))
    return duplas


def montar_dupla(vizinhos, duplas, conhecidos, rng, descansando=()):
    livres = {meio: [d for d in lista if not set(d) & set(descansando)] for meio, lista in duplas.items()}
    meios = [m for m in NO_MEIO if livres.get(m)]
    meio = rng.choices(meios, [PESOS[NO_MEIO.index(m)] for m in meios])[0]
    de, para = rng.choice(livres[meio])
    return {"de": de, "para": para, "exemplo": caminho_mais_curto(vizinhos, de, para, conhecidos, rng)[1:-1]}


def elencos_em_json(elencos, nomes_dos_times):
    """[[time, ano em que a temporada começa, [ids], [pares que não jogaram juntos: i * 100 + j, posições em ids]]]."""
    saida = []
    for (temporada, time), elenco in sorted(elencos.items()):
        ids = sorted(elenco["jogadores"])
        sem_jogar = [i * 100 + j for i, j in combinations(range(len(ids)), 2) if (ids[i], ids[j]) not in elenco["pares"]]
        saida.append([nomes_dos_times[temporada, time], int(temporada[:4]), ids, sem_jogar])
    return saida


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    antes = json.loads(ARQUIVO_DIAS.read_text(encoding="utf-8")) if ARQUIVO_DIAS.exists() else None
    indice = antes and {"inicio": antes["inicio"], "dias": len(antes["dias"])}
    mantidos = publicados(date.fromisoformat(args.inicio), date.today(), indice)

    candidatos = {int(a.stem): json.loads(a.read_text(encoding="utf-8")) for a in PASTA_CARREIRAS.glob("*.json")}
    with conectar_leitura() as con:
        elencos = elencos_do_banco(con.execute(SQL_PARTIDAS))
        nomes = {(s, t): n for s, t, n in con.execute(
            "SELECT DISTINCT g.season, tg.team_id, tg.team_name FROM team_games tg JOIN games g USING (game_id)")}
    ultima = max(temporada for temporada, _ in elencos)
    novos = elencos_das_carreiras(candidatos, ultima)
    for temporada, time in novos:
        nomes[temporada, time] = nomes[ultima, time]
    elencos |= novos
    vizinhos = grafo(elencos)

    conhecidos = {i for i, d in candidatos.items() if d["temporadas"] and elegivel(d) and geracao(d) is not None}
    destaques = {i for i in conhecidos if i in vizinhos and (
        total_de_pontos(candidatos[i]["temporadas"]) >= PONTOS_DE_DESTAQUE
        or any(p["DESCRIPTION"] == "NBA All-Star" for p in candidatos[i]["premios"]))}

    duplas = duplas_possiveis(vizinhos, destaques, conhecidos)

    dias = []
    for numero in range(1, args.dias + 1):
        recentes = {i for dia in dias[-DESCANSO:] for i in (dia["de"], dia["para"])}
        rng = random.Random(f"{SEMENTE}-{numero}")
        dias.append(montar_dupla(vizinhos, duplas, conhecidos, rng, recentes))
    if mantidos:
        dias[:mantidos] = antes["dias"][:mantidos]
    gravar(ARQUIVO_DIAS, {"inicio": args.inicio, "dias": dias})

    rng = random.Random(SEMENTE + 1)
    gravar(ARQUIVO_ILIMITADO, [montar_dupla(vizinhos, duplas, conhecidos, rng) for _ in range(ILIMITADOS)])
    gravar(ARQUIVO_COMPANHEIROS, elencos_em_json(elencos, nomes))
    print(f"{args.dias} dias a partir de {args.inicio} ({mantidos} mantidos); {len(destaques)} jogadores nas pontas, "
          f"{len(vizinhos)} para ligar")


if __name__ == "__main__":
    principal()
