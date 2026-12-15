import sqlite3

from pistas_carreira import completar


def banco_de_teste():
    conexao = sqlite3.connect(":memory:")
    conexao.executescript("""
        CREATE TABLE games (game_id TEXT, season TEXT, season_type TEXT, game_date TEXT);
        CREATE TABLE player_games (game_id TEXT, player_id INTEGER, pts INTEGER);
        INSERT INTO games VALUES ('1', '2005-06', 'regular', '2006-01-22'), ('2', '2007-08', 'regular', '2008-03-01'),
                                 ('3', '2008-09', 'playoffs', '2009-05-01'), ('4', '2009-10', 'regular', '2010-01-01');
        INSERT INTO player_games VALUES ('1', 977, 81), ('2', 977, 50), ('3', 977, 90),
                                        ('2', 5, 40), ('4', 5, 40);
    """)
    return conexao


def desafio(jogador, primeira):
    return {"jogador": jogador, "linhas": [{"temporada": primeira}], "pistas": {}}


def test_recorde_da_temporada_regular_e_primeira_vez_que_bateu():
    desafios = [desafio(977, "1996-97"), desafio(5, "2007-08")]
    assert completar(desafios, banco_de_teste()) == 0
    # O jogo de playoffs (90) não conta.
    assert desafios[0]["pistas"]["recorde"] == {"pts": 81, "temporada": "2005-06"}
    assert desafios[1]["pistas"]["recorde"] == {"pts": 40, "temporada": "2007-08"}


def test_carreira_antes_de_1970_fica_sem_recorde():
    desafios = [desafio(977, "1965-66")]
    assert completar(desafios, banco_de_teste()) == 1
    assert desafios[0]["pistas"]["recorde"] is None
