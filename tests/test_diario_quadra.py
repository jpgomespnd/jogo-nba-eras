"""Os jogos da quadra (scripts/diario_quadra.py): caminhos, armadilha, alvo e sorteio."""

import random
from itertools import product

from diario_quadra import (COLUNAS, ESTATISTICAS, JOGOS, ao_alcance, caminhos, estatistica_do_dia, extremos, geracao,
                           montar_dia, ordem_das_estatisticas, soma_gulosa, sortear_alvo, vale_a_pena)


def somas_de_todos_os_caminhos(valores):
    for caminho in product(range(COLUNAS), repeat=len(valores)):
        if all(abs(a - b) <= 1 for a, b in zip(caminho, caminho[1:])):
            yield sum(linha[c] for linha, c in zip(valores, caminho))


def test_o_passe_so_alcanca_os_vizinhos():
    assert ao_alcance(0) == [0, 1]
    assert ao_alcance(2) == [1, 2, 3]
    assert ao_alcance(3) == [2, 3]


def test_extremos_batem_com_todos_os_caminhos():
    rng = random.Random(3)
    for _ in range(30):
        valores = [[rng.randint(1, 100) for _ in range(COLUNAS)] for _ in range(5)]
        somas = list(somas_de_todos_os_caminhos(valores))
        assert extremos(valores) == (min(somas), max(somas))


def test_armadilha():
    # O 10 da primeira linha parece o melhor, mas só o outro lado alcança o 50.
    armadilha = [[10, 1, 1, 8], [1, 1, 1, 50]]
    assert soma_gulosa(armadilha) == 11 and vale_a_pena(armadilha, "caminho")
    assert not vale_a_pena([[10, 1, 1, 1], [50, 1, 1, 1]], "caminho")
    assert vale_a_pena([[10, 1, 1, 1], [50, 1, 1, 1]], "cravar")


def test_montar_dia_nao_repete_ninguem_e_tem_armadilha():
    rng = random.Random(1)
    jogadores = [{g * 100 + i: {"pts": rng.randint(5000, 30000)} for i in range(20)} for g in range(5)]
    jogadores[0][99] = {"reb": 1}
    for _ in range(20):
        linhas, valores = montar_dia(jogadores, "pts", "caminho", rng)
        ids = [i for linha in linhas for i in linha]
        assert len(ids) == len(set(ids)) == 20 and 99 not in ids
        assert valores == [[jogadores[g][i]["pts"] for i in linha] for g, linha in enumerate(linhas)]
        assert vale_a_pena(valores, "caminho")


def test_geracao_pela_estreia():
    def estreia(temporada):
        return geracao({"temporadas": [{"SEASON_ID": temporada}]})

    assert estreia("1989-90") is None
    assert [estreia(t) for t in ("1990-91", "2009-10", "2010-11", "2017-18", "2023-24")] == [0, 1, 2, 3, 4]


def test_estatisticas_em_rodizio():
    ordem = ordem_das_estatisticas(20, random.Random(1))
    assert set(ordem[:len(ESTATISTICAS)]) == set(ESTATISTICAS) and len(ordem) == 20


def test_alvo_sempre_da_para_cravar_e_fica_longe_dos_extremos():
    rng = random.Random(2)
    for _ in range(50):
        valores = [[rng.randint(1, 300) / 10 for _ in range(COLUNAS)] for _ in range(5)]
        somas = {round(s, 1) for s in somas_de_todos_os_caminhos(valores)}
        assert somas == {round(sum(v[c] for v, c in zip(valores, p)), 1) for p in caminhos(5)}
        alvo = sortear_alvo(valores, rng)
        assert alvo in somas and min(somas) < alvo < max(somas)


def test_os_dois_jogos_do_dia_usam_estatisticas_diferentes():
    ordem = ordem_das_estatisticas(30, random.Random(1))
    assert all(len({estatistica_do_dia(ordem, n, jogo) for jogo in JOGOS}) == 2 for n in range(1, 31))
