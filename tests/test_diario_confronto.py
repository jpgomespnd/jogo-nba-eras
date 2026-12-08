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


def box(linhas):
    return pd.DataFrame(
        [{"Jogador": n, "PTS": p, "REB": r, "AST": a, "ARR": f"{p // 2}-{p}", "LL": "0-0", "ROB": 0, "TOC": 0,
          "FAL": 2, "ERR": 1} for n, p, r, a in linhas]
    )


def jogo(pts_a, pts_b, vitorias_a, vitorias_b, cesta=None):
    a = box([("Astro A", 30, 8, 5), ("Ala A", 12, 4, 2)])
    b = box([("Astro B", 25, 10, 3), ("Pivô B", 10, 12, 1)])
    return {"pts_a": pts_a, "pts_b": pts_b, "vitorias_a": vitorias_a, "vitorias_b": vitorias_b, "prorrogacoes": 0,
            "box_a": a, "box_b": b, "cesta_da_vitoria": cesta,
            "lideres": ({"PTS": ("Astro A", 30), "REB": ("Astro A", 8), "AST": ("Astro A", 5)},
                        {"PTS": ("Astro B", 25), "REB": ("Pivô B", 12), "AST": ("Astro B", 3)})}


def test_serie_compacta_tem_vencedor_jogos_e_mvp_com_id():
    cesta = {"indice": 120, "jogador": "Astro A", "relogio": "0:02", "tipo": "game_winner"}
    jogos = [jogo(100, 90, 1, 0), jogo(95, 99, 1, 1), jogo(101, 100, 2, 1, cesta), jogo(110, 90, 3, 1),
             jogo(104, 98, 4, 1)]
    jogadores_a = [{"id": 10, "nome": "Astro A", "pts": 28.0}, {"id": 11, "nome": "Ala A", "pts": 11.0}]
    s = dc.serie_compacta(jogos, jogadores_a, [{"id": 20, "nome": "Astro B", "pts": 24.0}])
    assert s["vencedor"] == "a"
    assert len(s["jogos"]) == 5
    assert s["jogos"][2]["cesta"] == {"jogador": "Astro A", "relogio": "0:02", "tipo": "game_winner"}
    assert s["jogos"][0]["lideres"][1]["REB"] == ["Pivô B", 12]
    assert s["mvp"] == {"id": 10, "nome": "Astro A", "pts": 30.0, "reb": 8.0, "ast": 5.0}


def test_publicados_mantem_os_dias_que_ja_foram_ao_ar():
    inicio = date(2026, 12, 8)
    indice = {"inicio": "2026-12-08", "dias": 365}
    assert dc.publicados(inicio, date(2026, 12, 7), indice) == 0
    assert dc.publicados(inicio, date(2026, 12, 10), indice) == 3
    assert dc.publicados(inicio, date(2026, 12, 10), {"inicio": "2026-12-09", "dias": 365}) == 0
    assert dc.publicados(inicio, date(2026, 12, 10), None) == 0
