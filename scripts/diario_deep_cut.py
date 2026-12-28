"""Gera o "Deep Cut" dos jogos diários: 5 perguntas por dia, e qualquer resposta certa vale, mas a rara vale mais.

Cada pergunta tem a lista de todas as respostas certas, tiradas do banco (box scores desde 1970-71, temporada
regular e playoffs). A raridade de cada resposta sai da fama do jogador dentro daquela lista: os pontos na carreira
(totais oficiais da NBA, de front/src/diarios/dados/totais.json). Quanto menos pontos, mais longe o arremesso:

    nível 0, bandeja (+10): os 40% mais famosos da lista
    nível 1, lance livre (+25): os 30% seguintes
    nível 2, bola de 3 (+45): os 20% seguintes
    nível 3, From the Logo (+70): os 10% menos conhecidos
    nível 4, Deep Cut (+100): só o menos conhecido de todos

Famílias de pergunta: jogou pelos dois times; uma marca num jogo pelo time; uma média numa temporada pelo time;
jogou no time numa década; jogou ao lado de um astro; e marcas de um jogo na liga inteira.

Uso: python scripts/diario_deep_cut.py [--inicio 2026-12-20] [--dias 365]
Os dias até hoje já publicados nunca mudam. As perguntas que sobram vão para o modo ilimitado.
"""

import argparse
import json
import random
import re
from datetime import date
from itertools import combinations

import pandas as pd

from banco import conectar_leitura
from diario_carreira import publicados
from diarios import DIAS_PADRAO, PASTA_DADOS, gravar

PASTA = PASTA_DADOS / "deepcut"
ARQUIVO_INDICE = PASTA_DADOS / "deepcut.json"
ARQUIVO_ILIMITADO = PASTA_DADOS / "ilimitado" / "deepcut.json"
ARQUIVO_TOTAIS = PASTA_DADOS / "totais.json"
INICIO_PADRAO = "2026-12-20"
SEMENTE = 2077
PERGUNTAS_POR_DIA = 5
# No mesmo dia, no máximo duas perguntas da mesma família.
MAXIMO_POR_FAMILIA = 2
# Uma pergunta volta só depois deste intervalo (o banco não tem perguntas para 365 dias sem repetir).
DIAS_SEM_REPETIR = 120

# Tamanho da lista de respostas: poucas deixa a pergunta impossível; muitas, sem graça.
MINIMO, MAXIMO = 12, 220
# Entre os limiares de uma mesma marca, fica o que dá a lista mais perto deste tamanho.
TAMANHO_IDEAL = 60

# Nome de cada franquia hoje e, entre parênteses, os nomes antigos que também contam.
FRANQUIAS = {
    1610612737: ("Hawks", "Hawks", None),
    1610612738: ("Celtics", "Celtics", None),
    1610612739: ("Cavaliers", "Cavaliers", None),
    1610612740: ("Pelicans", "Pelicans", "incl. New Orleans Hornets"),
    1610612741: ("Bulls", "Bulls", None),
    1610612742: ("Mavericks", "Mavericks", None),
    1610612743: ("Nuggets", "Nuggets", None),
    1610612744: ("Warriors", "Warriors", None),
    1610612745: ("Rockets", "Rockets", None),
    1610612746: ("Clippers", "Clippers", "incl. Buffalo Braves"),
    1610612747: ("Lakers", "Lakers", None),
    1610612748: ("Heat", "Heat", None),
    1610612749: ("Bucks", "Bucks", None),
    1610612750: ("Timberwolves", "Timberwolves", None),
    1610612751: ("Nets", "Nets", None),
    1610612752: ("Knicks", "Knicks", None),
    1610612753: ("Magic", "Magic", None),
    1610612754: ("Pacers", "Pacers", None),
    1610612755: ("76ers", "76ers", None),
    1610612756: ("Suns", "Suns", None),
    1610612757: ("Trail Blazers", "Trail Blazers", None),
    1610612758: ("Kings", "Kings", "incl. Cincinnati Royals"),
    1610612759: ("Spurs", "Spurs", None),
    1610612760: ("Thunder", "Thunder", "incl. Seattle SuperSonics"),
    1610612761: ("Raptors", "Raptors", None),
    1610612762: ("Jazz", "Jazz", None),
    1610612763: ("Grizzlies", "Grizzlies", None),
    1610612764: ("Wizards", "Wizards", "incl. Bullets"),
    1610612765: ("Pistons", "Pistons", None),
    1610612766: ("Hornets", "Hornets", "incl. Bobcats"),
}
NOTA_PT = {"incl. New Orleans Hornets": "inclui o New Orleans Hornets", "incl. Buffalo Braves": "inclui o Buffalo Braves",
           "incl. Cincinnati Royals": "inclui o Cincinnati Royals",
           "incl. Seattle SuperSonics": "inclui o Seattle SuperSonics", "incl. Bullets": "inclui o Bullets",
           "incl. Bobcats": "inclui o Bobcats"}

# Marcas num jogo: (campo, limiares, texto em inglês, texto em português). {n} é o limiar.
MARCAS_DE_JOGO = [
    ("pts", [30, 35, 40, 45, 50, 55, 60], "Scored {n}+ points in a game", "Fez {n} pontos ou mais num jogo"),
    ("reb", [18, 20, 22, 25, 27, 30], "Grabbed {n}+ rebounds in a game", "Pegou {n} rebotes ou mais num jogo"),
    ("ast", [12, 14, 16, 18, 20, 22], "Dished {n}+ assists in a game", "Deu {n} assistências ou mais num jogo"),
    ("fg3m", [6, 7, 8, 9, 10, 11], "Made {n}+ threes in a game", "Acertou {n} bolas de 3 ou mais num jogo"),
    ("blk", [6, 7, 8, 10, 11], "Blocked {n}+ shots in a game", "Deu {n} tocos ou mais num jogo"),
    ("stl", [6, 7, 8, 9], "Had {n}+ steals in a game", "Fez {n} roubos ou mais num jogo"),
    ("triplo", [1], "Had a triple-double", "Fez um triplo-duplo"),
    ("vinte_vinte", [1], "Had a 20-20 game (points and rebounds)", "Fez um 20-20 (pontos e rebotes) num jogo"),
]
# Médias numa temporada regular pelo time (com pelo menos JOGOS_NA_TEMPORADA jogos por ele).
MEDIAS = [
    ("pts", [15, 18, 20, 22, 25, 28], "Averaged {n}+ points in a season", "Teve média de {n} pontos ou mais numa temporada"),
    ("reb", [8, 10, 12], "Averaged {n}+ rebounds in a season", "Teve média de {n} rebotes ou mais numa temporada"),
    ("ast", [6, 7, 8, 10], "Averaged {n}+ assists in a season", "Teve média de {n} assistências ou mais numa temporada"),
    ("fg3m", [1.5, 2, 2.5, 3], "Averaged {n}+ threes made in a season", "Teve média de {n} bolas de 3 ou mais numa temporada"),
    ("blk", [1.5, 2, 2.5], "Averaged {n}+ blocks in a season", "Teve média de {n} tocos ou mais numa temporada"),
    ("stl", [1.5, 2], "Averaged {n}+ steals in a season", "Teve média de {n} roubos ou mais numa temporada"),
]
JOGOS_NA_TEMPORADA = 40
# Astros: quem fez mais pontos no banco; a pergunta é quem jogou ao lado dele (mesmo time, mesmo jogo).
ASTROS = 80

SQL = """
    SELECT pg.player_id, pg.team_id, pg.game_id, pg.pts, pg.reb, pg.ast, pg.stl, pg.blk, pg.fg3m,
           g.season, g.season_type
    FROM player_games pg JOIN games g USING (game_id)
    WHERE pg.minutes IS NULL OR pg.minutes > 0
"""


def numero(n, idioma="en"):
    texto = str(int(n)) if float(n).is_integer() else str(n)
    return texto.replace(".", ",") if idioma == "pt" else texto


def time_en(t):
    nome, _, nota = FRANQUIAS[t]
    return f"the {nome}" + (f" ({nota})" if nota else "")


def time_pt(t):
    _, nome, nota = FRANQUIAS[t]
    return f"pelo {nome}" + (f" ({NOTA_PT[nota]})" if nota else "")


def melhor_limiar(opcoes):
    """opcoes: [(limiar, ids)]. A lista de tamanho válido mais perto do ideal, ou None."""
    validas = [(abs(len(ids) - TAMANHO_IDEAL), limiar, ids) for limiar, ids in opcoes if MINIMO <= len(ids) <= MAXIMO]
    return min(validas, key=lambda v: v[0])[1:] if validas else None


def perguntas(jogos):
    """Todas as perguntas possíveis: {chave, familia, en, pt, ids}."""
    saida = []

    def nova(chave, familia, en, pt, ids):
        if MINIMO <= len(ids) <= MAXIMO:
            saida.append({"chave": chave, "familia": familia, "en": en, "pt": pt, "ids": sorted(int(i) for i in ids)})

    jogos = jogos[jogos.team_id.isin(FRANQUIAS)]
    jogos = jogos.assign(
        triplo=((jogos[["pts", "reb", "ast", "stl", "blk"]] >= 10).sum(axis=1) >= 3).astype(int),
        vinte_vinte=((jogos.pts >= 20) & (jogos.reb >= 20)).astype(int),
    )

    # Jogou pelos dois times.
    por_time = jogos.groupby("team_id").player_id.unique().map(set)
    for a, b in combinations(sorted(por_time.index), 2):
        nova(f"dupla:{a}:{b}", "dupla", f"Played for {time_en(a)} and {time_en(b)}",
             f"Jogou {time_pt(a)} e {time_pt(b)}", por_time[a] & por_time[b])

    # Uma marca num jogo pelo time, e na liga inteira (temporada regular e playoffs).
    for campo, limiares, en, pt in MARCAS_DE_JOGO:
        for t, do_time in jogos.groupby("team_id"):
            escolha = melhor_limiar([(n, set(do_time.player_id[do_time[campo] >= n])) for n in limiares])
            if escolha:
                n, ids = escolha
                nova(f"jogo:{campo}:{n}:{t}", "jogo", f"{en.format(n=numero(n))} for {time_en(t)}",
                     f"{pt.format(n=numero(n, 'pt'))} {time_pt(t)}", ids)
        for n in limiares:
            ids = set(jogos.player_id[jogos[campo] >= n])
            nova(f"liga:{campo}:{n}", "liga", en.format(n=numero(n)), pt.format(n=numero(n, "pt")), ids)
            playoffs = jogos[jogos.season_type == "playoffs"]
            ids = set(playoffs.player_id[playoffs[campo] >= n])
            nova(f"playoffs:{campo}:{n}", "liga", f"{en.format(n=numero(n))} in the playoffs",
                 f"{pt.format(n=numero(n, 'pt'))} nos playoffs", ids)

    # Uma média numa temporada regular pelo time.
    regular = jogos[jogos.season_type == "regular"]
    temporadas = regular.groupby(["player_id", "team_id", "season"]).agg(
        jogos=("game_id", "size"), pts=("pts", "mean"), reb=("reb", "mean"), ast=("ast", "mean"),
        fg3m=("fg3m", "mean"), blk=("blk", "mean"), stl=("stl", "mean")).reset_index()
    temporadas = temporadas[temporadas.jogos >= JOGOS_NA_TEMPORADA]
    for campo, limiares, en, pt in MEDIAS:
        for t, do_time in temporadas.groupby("team_id"):
            escolha = melhor_limiar([(n, set(do_time.player_id[do_time[campo] >= n])) for n in limiares])
            if escolha:
                n, ids = escolha
                nova(f"media:{campo}:{n}:{t}", "media", f"{en.format(n=numero(n))} for {time_en(t)}",
                     f"{pt.format(n=numero(n, 'pt'))} {time_pt(t)}", ids)

    # Jogou no time numa década.
    decada = jogos.season.str[:3] + "0"
    for (t, d), ids in jogos.groupby([jogos.team_id, decada]).player_id.unique().items():
        nova(f"decada:{t}:{d}", "decada", f"Played for {time_en(t)} in the {d}s",
             f"Jogou {time_pt(t)} nos anos {d[2:] if d < '2000' else d}", set(ids))

    # Jogou ao lado de um astro.
    pontos = jogos.groupby("player_id").pts.sum().nlargest(ASTROS)
    nomes = NOMES
    for astro in pontos.index:
        dele = jogos[jogos.player_id == astro][["game_id", "team_id"]]
        juntos = jogos.merge(dele, on=["game_id", "team_id"])
        ids = set(juntos.player_id) - {astro}
        nome = nomes.get(int(astro))
        if nome:
            nova(f"astro:{astro}", "astro", f"Played alongside {nome}", f"Jogou ao lado de {nome}", ids)
    return saida


def fama(ids, totais, pontos_no_banco):
    """Pontos na carreira: o total oficial da NBA ou, sem ele, a soma do banco."""
    return {i: totais.get(str(i), [None])[0] or pontos_no_banco.get(i, 0) for i in ids}


def com_niveis(pergunta, pontos):
    """As respostas da mais famosa para a menos, cada uma com o nível (0 bandeja a 4 Deep Cut)."""
    ids = sorted(pergunta["ids"], key=lambda i: (-pontos[i], i))
    ultimo = len(ids) - 1
    respostas = []
    for k, i in enumerate(ids):
        fracao = k / ultimo
        nivel = 4 if k == ultimo else 0 if fracao < 0.4 else 1 if fracao < 0.7 else 2 if fracao < 0.9 else 3
        respostas.append([i, nivel])
    saida = {"chave": pergunta["chave"], "en": pergunta["en"], "pt": pergunta["pt"], "respostas": respostas}
    # As médias contam só a temporada regular; o resto, temporada regular e playoffs.
    if pergunta["familia"] == "media":
        saida["regular"] = True
    return saida


def agenda(perguntas, dias, rng):
    """5 perguntas por dia, no máximo 2 da mesma família, e nenhuma volta antes de DIAS_SEM_REPETIR dias."""
    ultima_vez = {}
    dias_lista = []
    for dia in range(dias):
        ordem = perguntas[:]
        rng.shuffle(ordem)
        # As que estão há mais tempo sem sair vêm primeiro.
        ordem.sort(key=lambda p: ultima_vez.get(p["chave"], -10**6))
        hoje, familias = [], {}
        for p in ordem:
            if dia - ultima_vez.get(p["chave"], -10**6) < DIAS_SEM_REPETIR:
                continue
            if familias.get(p["familia"], 0) >= MAXIMO_POR_FAMILIA:
                continue
            hoje.append(p)
            familias[p["familia"]] = familias.get(p["familia"], 0) + 1
            if len(hoje) == PERGUNTAS_POR_DIA:
                break
        if len(hoje) < PERGUNTAS_POR_DIA:
            raise ValueError(f"Faltaram perguntas no dia {dia + 1}.")
        for p in hoje:
            ultima_vez[p["chave"]] = dia
        rng.shuffle(hoje)
        dias_lista.append(hoje)
    return dias_lista


NOMES = {}


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    parser.add_argument("--contar", action="store_true", help="só mostra quantas perguntas há de cada família")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)

    jogadores = json.loads((PASTA_DADOS / "jogadores.json").read_text(encoding="utf-8"))
    NOMES.update({j[0]: j[1] for j in jogadores})
    totais = json.loads(ARQUIVO_TOTAIS.read_text(encoding="utf-8"))["jogadores"]
    with conectar_leitura() as conexao:
        jogos = pd.read_sql(SQL, conexao)
    todas = perguntas(jogos)
    if args.contar:
        print(pd.Series([p["familia"] for p in todas]).value_counts().to_string(), len(todas))
        return

    pontos_no_banco = jogos.groupby("player_id").pts.sum().to_dict()
    pontos = fama({i for p in todas for i in p["ids"]}, totais, pontos_no_banco)
    indice = json.loads(ARQUIVO_INDICE.read_text(encoding="utf-8")) if ARQUIVO_INDICE.exists() else None
    mantidos = publicados(inicio, date.today(), indice)
    dias = agenda(todas, args.dias, random.Random(SEMENTE))
    for numero_do_dia in range(mantidos + 1, args.dias + 1):
        gravar(PASTA / f"{numero_do_dia:04d}.json",
               {"perguntas": [com_niveis(p, pontos) for p in dias[numero_do_dia - 1]]})
    for sobra in PASTA.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": args.inicio, "dias": args.dias})
    # O ilimitado sorteia entre todas: com tão poucas perguntas, tirar as dos diários deixaria quase nada.
    gravar(ARQUIVO_ILIMITADO, [com_niveis(p, pontos) for p in todas])
    print(f"{args.dias} dias a partir de {args.inicio} ({mantidos} mantidos); {len(todas)} perguntas no total")


if __name__ == "__main__":
    principal()
