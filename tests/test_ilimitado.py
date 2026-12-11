"""O modo ilimitado (scripts/ilimitado.py): o que fica de fora e as listas recentes do Top 100."""

import random

import pandas as pd

from ilimitado import linhas_livres, listas_recentes, top_de_medias


def test_linhas_livres_deixa_de_fora_o_que_ja_esta_no_diario_e_limita_cada_jogador():
    atuacoes = pd.DataFrame([{"game_date": f"2001-01-{d:02d}", "player_id": j} for d in range(1, 11) for j in (1, 2)])
    usados = {("2001-01-01", 1), ("2001-01-02", 2)}
    escolhidas = linhas_livres(atuacoes, usados, random.Random(1), total=20, por_jogador=3)
    chaves = [(a.game_date, a.player_id) for a in escolhidas]
    assert len(chaves) == len(set(chaves)) == 6
    assert not usados & set(chaves)


def totais():
    linhas = []
    for temporada in ("2004-05", "2025-26"):
        for fase in ("regular", "playoffs"):
            for i in range(120):
                linhas.append({"player_id": i, "player_name": f"J{i:03d}", "season": temporada, "season_type": fase,
                               **dict.fromkeys(("pts", "reb", "ast", "stl", "blk", "fg3m", "ftm"), 1000 - i),
                               "jogos": 60 if i < 110 else 10})
    return pd.DataFrame(linhas)


def test_listas_recentes_tem_100_nomes_e_os_tipos_certos():
    listas = listas_recentes(totais())
    assert {l["tipo"] for l in listas} == {"temporada", "media", "decada", "seculo", "ativos"}
    assert all(len(l["lista"]) == 100 for l in listas)
    assert {l["decada"] for l in listas if l["tipo"] == "decada"} == {"2000", "2020"}
    soma = next(l for l in listas if l["tipo"] == "seculo" and l["fase"] == "regular" and l["estatistica"] == "pts")
    assert soma["lista"][0] == [0, "J000", 2000]


def test_media_exige_jogos_minimos():
    tabela = pd.DataFrame({"player_id": range(120), "player_name": [f"J{i}" for i in range(120)],
                           "pts": [5000] * 5 + [600] * 115, "jogos": [10] * 5 + [60] * 115})
    lista = top_de_medias(tabela, "pts")
    assert len(lista) == 100 and all(i >= 5 and v == 10.0 for i, _, v in lista)
