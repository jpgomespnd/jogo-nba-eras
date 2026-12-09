import random

import diario_maior_menor as mm


def temporada(ano, time="BOS", gp=80, pts=1600, reb=400, ast=200, stl=80, blk=40, fg3m=100, fg3a=280, ftm=300, fta=380):
    return {"SEASON_ID": ano, "TEAM_ABBREVIATION": time, "GP": gp, "PTS": pts, "REB": reb, "AST": ast, "STL": stl,
            "BLK": blk, "FG3M": fg3m, "FG3A": fg3a, "FTM": ftm, "FTA": fta}


def test_troca_conta_so_a_linha_tot():
    temporadas = mm.temporadas_da_carreira([
        temporada("2003-04"),
        temporada("2004-05", "TOT", gp=70, pts=1400),
        temporada("2004-05", "DEN", gp=30, pts=600),
        temporada("2004-05", "LAL", gp=40, pts=800),
    ])
    assert mm.valor(temporadas, "pts") == 3000
    assert mm.valor(temporadas, "jogos") == 150
    assert mm.valor(temporadas, "pts_pj") == 20.0


def test_estatistica_que_nao_existia_fica_de_fora():
    antigo = [temporada("1965-66", stl=None, blk=None, fg3m=None, fg3a=None)]
    assert mm.valor(antigo, "stl_pj") is None
    assert mm.valor(antigo, "fg3m") is None
    assert mm.valor(antigo, "pts") == 1600


def test_percentual_precisa_de_tentativas_minimas():
    poucas = [temporada("2010-11", fg3m=50, fg3a=120)]
    assert mm.valor(poucas, "fg3_pct") is None
    muitas = [temporada(f"{2010 + k}-{str(2011 + k)[-2:]}", fg3m=100, fg3a=250) for k in range(3)]
    assert mm.valor(muitas, "fg3_pct") == 40.0


def test_par_perto_e_sem_empate():
    assert mm.perto(10, 12)
    assert not mm.perto(10, 10)
    assert not mm.perto(10, 20)


def test_dia_tem_11_jogadores_10_estatisticas_e_pares_proximos():
    rng = random.Random(3)
    jogadores = {i: {e: 100 + i for e in mm.ESTATISTICAS} for i in range(60)}
    ids, estatisticas = mm.montar_dia(jogadores, rng)
    assert len(ids) == 11 and len(set(ids)) == 11
    assert len(estatisticas) == 10 and len(set(estatisticas)) == 10
    for k, e in enumerate(estatisticas):
        assert mm.perto(jogadores[ids[k]][e], jogadores[ids[k + 1]][e])
