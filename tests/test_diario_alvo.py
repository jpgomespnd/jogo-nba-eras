"""O "How Close?" (scripts/diario_alvo.py): totais, quinteto do alvo e rodízio de estatísticas."""

import random

import pandas as pd

from diario_alvo import ESTATISTICAS, ler_totais, montar_dias, ordem_das_estatisticas, sortear_quinteto

PTS = list(ESTATISTICAS).index("pts")
FG3M = list(ESTATISTICAS).index("fg3m")


def totais_de_teste(n=100):
    return {i: [100 * i + k for k in range(len(ESTATISTICAS))] for i in range(1, n + 1)}


def test_totais_guardam_a_falta_de_registro():
    tabela = pd.DataFrame([{"PLAYER_ID": 1, "PTS": 10, "REB": 2.0, "AST": 3, "STL": None, "BLK": None, "FG3M": None,
                            "PF": 7}])
    assert ler_totais(tabela) == {1: [10, 2, 3, None, None, None, 7]}


def test_o_alvo_e_a_soma_de_cinco_jogadores_diferentes():
    totais = totais_de_teste()
    rng = random.Random(1)
    for _ in range(50):
        quinteto, alvo = sortear_quinteto(totais, list(totais), "pts", rng)
        assert len(set(quinteto)) == 5 and alvo == sum(totais[i][PTS] for i in quinteto)
        # Do meio do ranking para cima.
        assert min(quinteto) > 30


def test_quem_nao_tem_a_estatistica_fica_fora_do_alvo():
    totais = totais_de_teste()
    for i in range(50, 101):
        totais[i][FG3M] = None
    quinteto, _ = sortear_quinteto(totais, list(totais), "fg3m", random.Random(2))
    assert max(quinteto) < 50


def test_estatisticas_em_rodizio_sem_repetir_em_dias_seguidos():
    ordem = ordem_das_estatisticas(200, random.Random(3))
    assert len(ordem) == 200 and set(ordem) == set(ESTATISTICAS)
    assert all(a != b for a, b in zip(ordem, ordem[1:]))


def test_os_dias_nao_dependem_de_quantos_sao_gerados():
    totais = totais_de_teste()
    assert montar_dias(10, totais, list(totais)) == montar_dias(30, totais, list(totais))[:10]
