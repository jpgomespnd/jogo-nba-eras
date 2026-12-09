import random
from datetime import date

import pandas as pd

import diario_confronto as dc
from eras import ERAS


def times_falsos():
    linhas = [
        ("1985-86", 1, 67, 82),  # forte
        ("1985-86", 2, 30, 82),  # fraco
        ("1995-96", 3, 72, 82),
        ("1998-99", 4, 37, 50),  # temporada curta: 74%
        ("2004-05", 5, 45, 82),  # campeão, mesmo sem 55 vitórias
        ("2015-16", 6, 73, 82),
    ]
    return pd.DataFrame(linhas, columns=["season", "team_id", "vitorias", "jogos"]).set_index(["season", "team_id"])


def test_candidatos_tem_fortes_e_campeoes():
    pool = dc.candidatos(times_falsos(), {("2004-05", 5)})
    assert pool == [("1985-86", 1), ("1995-96", 3), ("1998-99", 4), ("2004-05", 5), ("2015-16", 6)]


def test_confronto_tem_decadas_diferentes_e_evita_recentes():
    pool = [("1985-86", 1), ("1995-96", 3), ("1998-99", 4), ("2015-16", 6)]
    rng = random.Random(1)
    for _ in range(50):
        a, b = dc.sortear_confronto(pool, rng, recentes={("2015-16", 6)}, chance_de=lambda x, y: 0.5)
        assert dc.decada(a[0]) != dc.decada(b[0])
        assert ("2015-16", 6) not in (a, b)


def test_confronto_prefere_o_equilibrado():
    pool = [("1985-86", 1), ("1995-96", 3), ("2015-16", 6)]
    # Só o duelo entre 1 e 3 é equilibrado; os outros têm favorito com 95%.
    def chance_de(x, y):
        return 0.55 if {x[1], y[1]} == {1, 3} else 0.95

    rng = random.Random(7)
    for _ in range(20):
        a, b = dc.sortear_confronto(pool, rng, set(), chance_de)
        assert {a[1], b[1]} == {1, 3}


def test_eras_em_rodizio():
    ordem = dc.ordem_das_eras(len(ERAS) * 2 + 1, random.Random(3))
    assert sorted(ordem[: len(ERAS)]) == sorted(ERAS)
    assert sorted(ordem[len(ERAS) : 2 * len(ERAS)]) == sorted(ERAS)


def test_publicados_mantem_os_dias_que_ja_foram_ao_ar():
    inicio = date(2026, 12, 8)
    indice = {"inicio": "2026-12-08", "dias": 365}
    assert dc.publicados(inicio, date(2026, 12, 7), indice) == 0
    assert dc.publicados(inicio, date(2026, 12, 10), indice) == 3
    assert dc.publicados(inicio, date(2026, 12, 10), {"inicio": "2026-12-09", "dias": 365}) == 0
    assert dc.publicados(inicio, date(2026, 12, 10), None) == 0
