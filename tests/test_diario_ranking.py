"""O "Where Does He Rank?" (scripts/diario_ranking.py): os 10 jogadores do dia."""

import random

import pytest

from diario_ranking import JOGADORES, sortear


def test_sorteia_dez_jogadores_com_numeros_diferentes():
    jogadores = {i: {"pts": 1000 + i // 2} for i in range(60)} | {99: {"reb": 5}}
    for semente in range(20):
        ids = sortear(jogadores, "pts", random.Random(semente))
        assert len(set(ids)) == JOGADORES and 99 not in ids
        assert len({jogadores[i]["pts"] for i in ids}) == JOGADORES


def test_sem_numeros_diferentes_suficientes_da_erro():
    with pytest.raises(ValueError):
        sortear({i: {"pts": i % 5} for i in range(60)}, "pts", random.Random(1))
