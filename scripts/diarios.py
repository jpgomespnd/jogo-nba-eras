"""Gera os desafios dos jogos diários com antecedência, num JSON que vai junto com o front.

Assim todo mundo vê o mesmo desafio no mesmo dia e a API (que dorme no plano grátis) não entra no jogo.
Hoje gera o "Quem fez essa linha?": uma atuação real de um jogo, e o jogador adivinha quem foi.

Uso: python scripts/diarios.py [--inicio 2026-12-09] [--dias 365]

Os desafios até hoje (inclusive) já publicados nunca mudam: rodar de novo, por exemplo depois de colocar
temporadas novas no banco, só troca os dias que ainda não chegaram.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from banco import RAIZ_DO_PROJETO, conectar_leitura

PASTA_DADOS = RAIZ_DO_PROJETO / "front" / "src" / "diarios" / "dados"
ARQUIVO_QUEM_FEZ = PASTA_DADOS / "quem-fez.json"
ARQUIVO_JOGADORES = PASTA_DADOS / "jogadores.json"

INICIO_PADRAO = "2026-12-08"
DIAS_PADRAO = 365
SEMENTE = 2026

# Atuações marcantes entram seja quem for o jogador (os 40 pontos de um reserva também contam).
PONTOS_MARCANTES = 40
# Jogadores conhecidos (muitos pontos na carreira) entram também com atuações grandes, mas menos raras.
PONTOS_DE_CONHECIDO = 8000
PONTOS_GRANDES = 30
PONTOS_GRANDES_PLAYOFF = 25
GAME_SCORE_MINIMO = 25
# Metade dos dias sai das marcantes, metade dos conhecidos; o mesmo jogador não volta antes deste intervalo.
CHANCE_MARCANTE = 0.5
DIAS_SEM_REPETIR = 60

ESTATISTICAS = ["minutes", "pts", "reb", "ast", "stl", "blk", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "tov"]
SUFIXOS = {"jr", "jr.", "sr", "sr.", "ii", "iii", "iv", "v"}

SQL_ATUACOES = """
    SELECT pg.game_id, pg.player_id, pg.player_name, pg.team_id,
           pg.minutes, pg.pts, pg.reb, pg.oreb, pg.dreb, pg.ast, pg.stl, pg.blk,
           pg.fgm, pg.fga, pg.fg3m, pg.fg3a, pg.ftm, pg.fta, pg.tov, pg.pf,
           g.season, g.season_type, g.game_date
    FROM player_games pg JOIN games g USING (game_id)
    WHERE pg.pts >= :pontos
       OR (pg.pts >= 10 AND pg.reb >= 10 AND pg.ast >= 10)
"""

SQL_TIMES_DO_JOGO = """
    SELECT game_id, team_id, team_abbreviation, team_name, is_home, won, pts
    FROM team_games WHERE game_id IN ({marcas})
"""

SQL_TOTAIS_DE_CARREIRA = """
    SELECT pg.player_id, SUM(pg.pts) AS pontos
    FROM player_games pg JOIN games g USING (game_id)
    WHERE g.season_type = 'regular'
    GROUP BY pg.player_id
"""

SQL_JOGADORES = """
    SELECT pg.player_id, pg.player_name, MIN(g.season) AS primeira, MAX(g.season) AS ultima
    FROM player_games pg JOIN games g USING (game_id)
    GROUP BY pg.player_id
"""

SQL_MEDIAS = """
    SELECT pg.player_id, g.season, COUNT(*) AS jogos,
           AVG(pg.pts) AS pts, AVG(pg.reb) AS reb, AVG(pg.ast) AS ast
    FROM player_games pg JOIN games g USING (game_id)
    WHERE g.season_type = 'regular' AND (pg.player_id, g.season) IN (VALUES {pares})
    GROUP BY pg.player_id, g.season
"""


def game_score(a):
    """Game Score de John Hollinger: um número só para o tamanho de uma atuação (40 é histórico, 10 é comum)."""
    valor = lambda campo: 0 if pd.isna(a[campo]) else a[campo]  # noqa: E731
    return (
        valor("pts") + 0.4 * valor("fgm") - 0.7 * valor("fga") - 0.4 * (valor("fta") - valor("ftm"))
        + 0.7 * valor("oreb") + 0.3 * valor("dreb") + valor("stl") + 0.7 * valor("ast") + 0.7 * valor("blk")
        - 0.4 * valor("pf") - valor("tov")
    )


def iniciais(nome):
    """'Shaquille O'Neal' -> 'S. O.'; sufixos como Jr. e III não contam ('Gary Trent Jr.' -> 'G. T.')."""
    partes = [p for p in nome.split() if p.lower() not in SUFIXOS]
    if len(partes) == 1:
        return f"{partes[0][0]}."
    return f"{partes[0][0]}. {partes[-1][0]}."


def triplo_duplo(a):
    return sum(a[c] >= 10 for c in ("pts", "reb", "ast", "stl", "blk") if not pd.isna(a[c])) >= 3


def classificar(atuacoes, conhecidos):
    """Separa as atuações em 'marcante' (qualquer jogador) e 'conhecido'; as que não servem ficam de fora."""
    atuacoes = atuacoes.copy()
    atuacoes["game_score"] = atuacoes.apply(game_score, axis=1)
    atuacoes["triplo_duplo"] = atuacoes.apply(triplo_duplo, axis=1)
    marcante = atuacoes.pts >= PONTOS_MARCANTES
    playoff = atuacoes.season_type == "playoffs"
    grande = (
        (atuacoes.pts >= PONTOS_GRANDES)
        | atuacoes.triplo_duplo
        | (playoff & (atuacoes.pts >= PONTOS_GRANDES_PLAYOFF))
    ) & (atuacoes.game_score >= GAME_SCORE_MINIMO)
    conhecido = atuacoes.player_id.isin(conhecidos) & grande
    atuacoes["grupo"] = None
    atuacoes.loc[conhecido, "grupo"] = "conhecido"
    atuacoes.loc[marcante, "grupo"] = "marcante"
    return atuacoes[atuacoes.grupo.notna()].reset_index(drop=True)


def carregar(conexao):
    """Atuações candidatas (com os dois times do jogo), jogadores conhecidos e a lista de todos os jogadores."""
    atuacoes = pd.read_sql(SQL_ATUACOES, conexao, params={"pontos": PONTOS_GRANDES_PLAYOFF})
    totais = pd.read_sql(SQL_TOTAIS_DE_CARREIRA, conexao)
    conhecidos = set(totais.player_id[totais.pontos >= PONTOS_DE_CONHECIDO])
    atuacoes = classificar(atuacoes, conhecidos)

    marcas = ",".join("?" * atuacoes.game_id.nunique())
    times = pd.read_sql(SQL_TIMES_DO_JOGO.format(marcas=marcas), conexao, params=list(atuacoes.game_id.unique()))
    proprio = times.add_suffix("_time").rename(columns={"game_id_time": "game_id", "team_id_time": "team_id"})
    rival = times.add_suffix("_rival").rename(columns={"game_id_rival": "game_id"})
    atuacoes = atuacoes.merge(proprio, on=["game_id", "team_id"])
    atuacoes = atuacoes.merge(rival, on="game_id")
    atuacoes = atuacoes[atuacoes.team_id != atuacoes.team_id_rival].reset_index(drop=True)

    jogadores = pd.read_sql(SQL_JOGADORES, conexao)
    return atuacoes, jogadores


def medias_da_temporada(conexao, escolhidas):
    """Médias de pontos, rebotes e assistências na temporada regular de cada (jogador, temporada) escolhido."""
    pares = sorted({(int(a["player_id"]), a["season"]) for a in escolhidas})
    if not pares:
        return {}
    valores = ",".join("(?, ?)" for _ in pares)
    medias = pd.read_sql(SQL_MEDIAS.format(pares=valores), conexao, params=[v for par in pares for v in par])
    return {(int(m.player_id), m.season): m for m in medias.itertuples()}


def escolher(atuacoes, dias, rng, recentes=()):
    """Sorteia uma atuação por dia sem repetir jogo e sem o mesmo jogador antes de DIAS_SEM_REPETIR dias.

    recentes: ids dos jogadores dos últimos dias já publicados, do mais antigo ao mais novo.
    """
    grupos = {g: lista.sample(frac=1, random_state=rng.randrange(2**32)) for g, lista in atuacoes.groupby("grupo")}
    usados = set()
    ultimos = list(recentes)[-DIAS_SEM_REPETIR:]
    escolhidas = []
    for _ in range(dias):
        ordem = ["marcante", "conhecido"] if rng.random() < CHANCE_MARCANTE else ["conhecido", "marcante"]
        escolhida = None
        for grupo in ordem:
            for i, a in grupos.get(grupo, pd.DataFrame()).iterrows():
                chave = (a.game_id, a.player_id)
                if chave in usados or a.player_id in ultimos:
                    continue
                escolhida = a
                usados.add(chave)
                break
            if escolhida is not None:
                break
        if escolhida is None:
            raise ValueError("Faltaram atuações para todos os dias: diminua --dias ou DIAS_SEM_REPETIR")
        escolhidas.append(escolhida)
        ultimos = (ultimos + [escolhida.player_id])[-DIAS_SEM_REPETIR:]
    return escolhidas


def numero_ou_nada(valor):
    """Números do banco como int; estatística que não existia na época (NULL) vira None ('—' na tela)."""
    return None if pd.isna(valor) else int(valor)


def desafio(a, medias):
    linha = {c: numero_ou_nada(a[c]) for c in ESTATISTICAS}
    media = medias.get((int(a["player_id"]), a["season"]))
    return {
        "jogador": int(a["player_id"]),
        "linha": linha,
        "pistas": {
            "temporada": a["season"],
            "playoffs": a["season_type"] == "playoffs",
            "data": a["game_date"],
            "placar": [int(a["pts_time"]), int(a["pts_rival"])],
            "venceu": bool(a["won_time"]),
            "em_casa": bool(a["is_home_time"]),
            "time": {"sigla": a["team_abbreviation_time"], "nome": a["team_name_time"]},
            "rival": {"sigla": a["team_abbreviation_rival"], "nome": a["team_name_rival"]},
            "medias": None if media is None else {
                "jogos": int(media.jogos),
                "pts": round(media.pts, 1),
                "reb": round(media.reb, 1),
                "ast": round(media.ast, 1),
            },
            "iniciais": iniciais(a["player_name"]),
        },
    }


def ler_existentes(arquivo):
    if not arquivo.exists():
        return None
    return json.loads(arquivo.read_text(encoding="utf-8"))


def montar(conexao, inicio, dias, hoje, existentes=None, semente=SEMENTE):
    """Lista de desafios de inicio em diante; os dias até hoje já publicados em existentes ficam como estavam."""
    atuacoes, jogadores = carregar(conexao)
    mantidos = []
    if existentes and existentes["inicio"] == inicio.isoformat():
        publicados = (hoje - inicio).days + 1
        mantidos = existentes["desafios"][: max(publicados, 0)]
    usados = {(d["pistas"]["data"], d["jogador"]) for d in mantidos}
    livres = atuacoes[[(d, j) not in usados for d, j in zip(atuacoes.game_date, atuacoes.player_id)]]
    rng = random.Random(f"{semente}-{len(mantidos)}")
    novos = escolher(livres, max(dias - len(mantidos), 0), rng, recentes=[d["jogador"] for d in mantidos])
    medias = medias_da_temporada(conexao, novos)
    desafios = mantidos + [desafio(a, medias) for a in novos]
    lista = sorted(
        ([int(j.player_id), j.player_name, j.primeira, j.ultima] for j in jogadores.itertuples()),
        key=lambda j: j[1],
    )
    return {"inicio": inicio.isoformat(), "desafios": desafios}, lista


def juntar_jogadores(lista, existentes):
    """A busca do banco mais quem já estava no arquivo e não está no banco (os jogadores de antes de 1970-71 que
    scripts/diario_top100.py acrescenta): rodar este script de novo não os apaga."""
    por_id = {j[0]: list(j) for j in lista}
    for id_, nome, primeira, ultima in existentes or []:
        if id_ in por_id:
            # O mesmo jogador nas duas listas: vale a carreira inteira (o banco só vê desde 1970-71).
            por_id[id_][2] = min(por_id[id_][2], primeira)
            por_id[id_][3] = max(por_id[id_][3], ultima)
        else:
            por_id[id_] = [id_, nome, primeira, ultima]
    return sorted(por_id.values(), key=lambda j: j[1])


def gravar(arquivo, dados):
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    arquivo.write_text(texto + "\n", encoding="utf-8")


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia do desafio #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")

    with conectar_leitura() as conexao:
        quem_fez, jogadores = montar(
            conexao, date.fromisoformat(args.inicio), args.dias, date.today(), ler_existentes(ARQUIVO_QUEM_FEZ)
        )
    # Perfil do jogador para as pistas (import aqui dentro: pistas_quem_fez também importa este arquivo).
    from pistas_quem_fez import completar

    completar(quem_fez["desafios"])
    gravar(ARQUIVO_QUEM_FEZ, quem_fez)
    jogadores = juntar_jogadores(jogadores, ler_existentes(ARQUIVO_JOGADORES))
    gravar(ARQUIVO_JOGADORES, jogadores)
    fim = date.fromisoformat(args.inicio) + timedelta(days=args.dias - 1)
    print(f"{len(quem_fez['desafios'])} desafios de {args.inicio} a {fim}; {len(jogadores)} jogadores na busca")


if __name__ == "__main__":
    principal()
