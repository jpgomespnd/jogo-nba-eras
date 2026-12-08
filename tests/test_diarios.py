import sqlite3
from datetime import date

import pandas as pd
import pytest

import diarios

ESQUEMA = """
    CREATE TABLE games (game_id TEXT, season TEXT, season_type TEXT, game_date TEXT);
    CREATE TABLE team_games (game_id TEXT, team_id INT, team_abbreviation TEXT, team_name TEXT,
                             is_home INT, won INT, pts INT);
    CREATE TABLE player_games (game_id TEXT, player_id INT, player_name TEXT, team_id INT, minutes INT,
                               pts INT, fgm INT, fga INT, fg3m INT, fg3a INT, ftm INT, fta INT, oreb INT,
                               dreb INT, reb INT, ast INT, stl INT, blk INT, tov INT, pf INT);
"""
CASA, FORA = 1, 2


def jogador(conexao, jogo, id_, nome, pts, reb=5, ast=5, stl=1, blk=0, time=CASA):
    conexao.execute(
        "INSERT INTO player_games VALUES (?,?,?,?,36,?,?,?,2,5,?,?,1,?,?,?,?,?,2,2)",
        (jogo, id_, nome, time, pts, pts // 2, pts, pts // 5, pts // 5, reb - 1, reb, ast, stl, blk),
    )


def jogo(conexao, id_, temporada="2015-16", tipo="regular", data="2016-01-01"):
    conexao.execute("INSERT INTO games VALUES (?,?,?,?)", (id_, temporada, tipo, data))
    conexao.execute("INSERT INTO team_games VALUES (?,?,'AAA','Time Casa',1,1,110)", (id_, CASA))
    conexao.execute("INSERT INTO team_games VALUES (?,?,'BBB','Time Fora',0,0,100)", (id_, FORA))


@pytest.fixture
def banco(monkeypatch):
    """Banco pequeno: um astro (muitos pontos na carreira) e vários jogadores comuns com um jogo de 40 cada."""
    monkeypatch.setattr(diarios, "PONTOS_DE_CONHECIDO", 300)
    conexao = sqlite3.connect(":memory:")
    conexao.executescript(ESQUEMA)
    for i in range(10):
        jogo(conexao, f"g{i}", data=f"2016-01-{i + 1:02d}")
        jogador(conexao, f"g{i}", 1, "Astro da Silva Jr.", 35, reb=12, ast=9)
        jogador(conexao, f"g{i}", 100 + i, f"Comum Numero{i}", 40 + i, time=FORA)
        jogador(conexao, f"g{i}", 200 + i, f"Reserva Trinta{i}", 30, time=FORA)
    yield conexao
    conexao.close()


@pytest.mark.parametrize(
    ("nome", "esperado"),
    [("Shaquille O'Neal", "S. O."), ("Gary Trent Jr.", "G. T."), ("Karl-Anthony Towns", "K. T."), ("Nene", "N.")],
)
def test_iniciais(nome, esperado):
    assert diarios.iniciais(nome) == esperado


def test_game_score_conta_estatistica_que_falta_como_zero():
    linha = dict(pts=40, fgm=15, fga=25, fta=10, ftm=8, oreb=2, dreb=8, stl=2, ast=5, blk=1, pf=3, tov=4)
    esperado = 40 + 6 - 17.5 - 0.8 + 1.4 + 2.4 + 2 + 3.5 + 0.7 - 1.2 - 4
    assert diarios.game_score(linha) == pytest.approx(esperado)
    assert diarios.game_score({**linha, "stl": None, "blk": float("nan")}) == pytest.approx(esperado - 2 - 0.7)


def test_classificar_inclui_40_pontos_de_qualquer_um_e_30_so_de_conhecido(banco):
    atuacoes, _ = diarios.carregar(banco)
    grupos = atuacoes.groupby("player_name").grupo.first()
    assert grupos["Comum Numero0"] == "marcante"
    assert grupos["Astro da Silva Jr."] == "conhecido"
    assert not atuacoes.player_name.str.startswith("Reserva").any()


def test_montar_gera_um_desafio_por_dia_sem_repetir_jogador_de_perto(banco, monkeypatch):
    monkeypatch.setattr(diarios, "DIAS_SEM_REPETIR", 3)
    quem_fez, jogadores = diarios.montar(banco, date(2026, 12, 9), 8, hoje=date(2026, 12, 1))
    desafios = quem_fez["desafios"]
    assert len(desafios) == 8
    ids = [d["jogador"] for d in desafios]
    for i in range(len(ids)):
        assert ids[i] not in ids[max(0, i - 3) : i]
    assert len({(d["pistas"]["data"], d["jogador"]) for d in desafios}) == 8
    nomes = {j[0]: j[1] for j in jogadores}
    assert all(d["jogador"] in nomes for d in desafios)
    primeiro = desafios[0]
    assert primeiro["pistas"]["iniciais"] == diarios.iniciais(nomes[primeiro["jogador"]])
    assert primeiro["pistas"]["medias"]["jogos"] == 10 if primeiro["jogador"] == 1 else 1


def test_pistas_do_ponto_de_vista_do_jogador(banco):
    quem_fez, _ = diarios.montar(banco, date(2026, 12, 9), 5, hoje=date(2026, 12, 1))
    for d in quem_fez["desafios"]:
        pistas = d["pistas"]
        if d["jogador"] == 1:
            assert (pistas["time"]["sigla"], pistas["rival"]["sigla"], pistas["placar"]) == ("AAA", "BBB", [110, 100])
            assert pistas["venceu"] and pistas["em_casa"]
        else:
            assert (pistas["time"]["sigla"], pistas["rival"]["sigla"], pistas["placar"]) == ("BBB", "AAA", [100, 110])
            assert not pistas["venceu"] and not pistas["em_casa"]


def test_rodar_de_novo_mantem_os_dias_ja_publicados(banco):
    inicio = date(2026, 12, 9)
    antes, _ = diarios.montar(banco, inicio, 6, hoje=date(2026, 12, 1))
    depois, _ = diarios.montar(banco, inicio, 6, hoje=date(2026, 12, 11), existentes=antes, semente=999)
    assert depois["desafios"][:3] == antes["desafios"][:3]
    assert len(depois["desafios"]) == 6


def test_estatistica_que_nao_existia_vira_none(banco):
    banco.execute("UPDATE player_games SET stl = NULL, blk = NULL")
    quem_fez, _ = diarios.montar(banco, date(2026, 12, 9), 3, hoje=date(2026, 12, 1))
    linha = quem_fez["desafios"][0]["linha"]
    assert linha["stl"] is None and linha["blk"] is None and linha["pts"] >= 30


def test_falta_de_atuacoes_avisa_em_vez_de_repetir(banco):
    with pytest.raises(ValueError, match="Faltaram"):
        diarios.escolher(pd.DataFrame({"grupo": []}), 1, diarios.random.Random(0))
