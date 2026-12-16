import random

import pytest

import diario_carreira as dc


def temporada(ano, time, gp=80, pts=1600, reb=400, ast=200, minutos=2800, idade=25):
    return {"SEASON_ID": ano, "TEAM_ABBREVIATION": time, "TEAM_ID": 1, "GP": gp, "PTS": pts, "REB": reb, "AST": ast,
            "MIN": minutos, "PLAYER_AGE": idade}


def test_temporada_com_troca_usa_o_total_e_lista_os_times():
    linhas = dc.linhas([
        temporada("2003-04", "DEN"),
        temporada("2004-05", "TOT", gp=70, pts=1400),
        temporada("2004-05", "DEN", gp=30, pts=600),
        temporada("2004-05", "LAL", gp=40, pts=800),
    ])
    assert len(linhas) == 2
    assert linhas[1]["times"] == ["DEN", "LAL"]
    assert linhas[1]["jogos"] == 70
    assert linhas[1]["pts"] == 20.0


def test_numero_que_nao_existia_fica_vazio():
    [linha] = dc.linhas([temporada("1949-50", "MNL", reb=None, minutos=None)])
    assert linha["reb"] is None
    assert linha["min"] is None
    assert linha["pts"] == 20.0


def test_draft_e_premios():
    assert dc.draft({"DRAFT_YEAR": "1998", "DRAFT_ROUND": "1", "DRAFT_NUMBER": "9"}) == {
        "ano": 1998, "rodada": 1, "escolha": 9}
    assert dc.draft({"DRAFT_YEAR": "Undrafted", "DRAFT_ROUND": "Undrafted", "DRAFT_NUMBER": "Undrafted"}) is None
    lista = [{"DESCRIPTION": d} for d in ["NBA All-Star"] * 3 + ["NBA Most Valuable Player", "NBA Player of the Week"]]
    assert dc.premios(lista) == {"mvp": 1, "all_star": 3}


def candidato(estreia, anos=6, pts=3000, draft="Undrafted"):
    inicio = int(estreia[:4])
    return {"temporadas": [temporada(f"{inicio + k}-{str(inicio + k + 1)[-2:]}", "BOS", pts=pts) for k in range(anos)],
            "perfil": {"DRAFT_YEAR": draft, "DRAFT_ROUND": "1", "DRAFT_NUMBER": "5"}}


def test_escolher_reveza_decadas_sem_repetir_e_pula_carreiras_curtas():
    candidatos = {i: candidato(f"{1970 + 10 * (i % 3)}-{71 + 10 * (i % 3)}") for i in range(9)}
    candidatos[99] = candidato("2000-01", anos=3)
    escolhidos = dc.escolher(candidatos, 6, random.Random(2), usados=[0])
    assert len(set(escolhidos)) == 6
    assert 0 not in escolhidos and 99 not in escolhidos
    decadas = [dc.decada_de_estreia(candidatos[i]) for i in escolhidos]
    assert set(decadas[:3]) == {197, 198, 199}


def test_escolher_pula_carreiras_de_antes_de_1970():
    candidatos = {1: candidato("1965-66"), 2: candidato("1975-76")}
    assert dc.escolher(candidatos, 1, random.Random(1)) == [2]


def test_escolher_avisa_quando_faltam():
    with pytest.raises(ValueError, match="Faltaram jogadores"):
        dc.escolher({1: candidato("1990-91")}, 2, random.Random(1))


def test_corte_de_pontos_depende_da_decada_do_draft():
    assert dc.elegivel(candidato("1995-96", pts=1100, draft="1995"))        # 6.600 >= 6.500
    assert not dc.elegivel(candidato("1985-86", pts=1100, draft="1985"))    # 6.600 < 8.500
    assert dc.elegivel(candidato("1985-86", pts=1500, draft="1985"))        # 9.000 >= 8.500
    assert not dc.elegivel(candidato("1975-76", pts=1500, draft="1975"))    # 9.000 < 12.000
    assert dc.elegivel(candidato("1975-76", pts=2100))                       # sem draft: vale a estreia; 12.600


def test_total_de_pontos_conta_a_linha_tot_e_nao_os_times():
    assert dc.total_de_pontos([
        temporada("2003-04", "DEN", pts=1000),
        temporada("2004-05", "TOT", pts=1400),
        temporada("2004-05", "DEN", pts=600),
        temporada("2004-05", "LAL", pts=800),
    ]) == 2400


def test_draftados_desde_2000_precisam_de_5000():
    assert dc.elegivel(candidato("2005-06", pts=900, draft="2005"))         # 5.400 >= 5.000
    assert not dc.elegivel(candidato("1995-96", pts=900, draft="1995"))     # 5.400 < 6.500
