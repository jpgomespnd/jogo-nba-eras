"""Anos 70 e 80: buracos no box score, estimativas, série melhor de 3 e times sem linha de 3.

Os primeiros testes usam dados fabricados; os do fim precisam do banco (completo ou enxuto) e são pulados sem ele.
"""

import numpy as np
import pandas as pd

from completar import proporcao_real
from elenco import preencher
from eras import ERAS, traduzir
from simulador import simular_series

COLUNAS = ["minutes", "pts", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "reb", "tov",
           "ast", "stl", "blk", "pf"]


def jogos_fabricados(n=40, sem_rebote_ofensivo=()):
    """n jogos de um time contra um adversário, sempre o mesmo box score; rebotes ofensivos apagados nos jogos dados."""
    linha = {"minutes": 240, "pts": 100, "fgm": 40, "fga": 90, "fg3m": 0, "fg3a": 0, "ftm": 20, "fta": 26,
             "oreb": 15, "dreb": 30, "reb": 45, "tov": 18, "ast": 22, "stl": 8, "blk": 5, "pf": 24}
    jogos = pd.DataFrame([{"season": "1975-76", "team_id": 1, **linha,
                           **{f"opp_{c}": v for c, v in linha.items()}} for _ in range(n)])
    jogos.loc[list(sem_rebote_ofensivo), ["oreb", "opp_oreb"]] = np.nan
    return jogos


def test_temporada_completa_da_a_soma_exata():
    totais, cobertura = proporcao_real(jogos_fabricados())
    assert totais.loc[("1975-76", 1), "oreb"] == 15 * 40
    assert cobertura.loc[("1975-76", 1), "oreb"] == 40


def test_buraco_vira_proporcao_dos_jogos_com_o_numero():
    # Metade dos jogos sem rebote ofensivo: 15 por jogo nos que têm, vezes os 40 jogos.
    totais, cobertura = proporcao_real(jogos_fabricados(sem_rebote_ofensivo=range(0, 40, 2)))
    assert cobertura.loc[("1975-76", 1), "oreb"] == 20
    assert np.isclose(totais.loc[("1975-76", 1), "oreb"], 15 * 40)


def test_poucos_jogos_com_o_numero_ficam_sem_valor():
    totais, _ = proporcao_real(jogos_fabricados(sem_rebote_ofensivo=range(35)))
    assert np.isnan(totais.loc[("1975-76", 1), "oreb"])


def test_serie_melhor_de_3():
    time = pd.Series(0.0, index=["rel_pace", "rel_tov_pct", "rel_opp_tov_pct", "rel_fta_rate", "rel_opp_fta_rate",
                                 "rel_fg3a_rate", "rel_opp_fg3a_rate", "rel_fg2_pct", "rel_opp_fg2_pct", "rel_fg3_pct",
                                 "rel_opp_fg3_pct", "rel_ft_pct", "rel_orb_pct", "rel_drb_pct"])
    liga = {"pace": 110.0, "ortg": 97.0, "tov_pct": 0.18, "orb_pct": 0.31, "fta_rate": 0.30, "fg3a_rate": 0.0,
            "fg2_pct": 0.46, "fg3_pct": 0.0, "ft_pct": 0.76, "mando": 3.7}
    r = simular_series(time, time.copy(), liga, n=400, formato="1-1-1", seed=1)
    assert set(r["placares"]) == {"a em 2", "b em 2", "a em 3", "b em 3"}
    assert 2 <= r["jogos_medios"] <= 3


def test_time_sem_bola_de_3_fica_na_media_da_era_de_destino():
    espalhamento = pd.DataFrame({"rel_fg3a_rate": [0.0, 0.03], "rel_fg2_pct": [0.02, 0.025]},
                                index=["1975-76", "2016-17"])
    time = pd.Series({"rel_fg3a_rate": 0.0, "rel_fg2_pct": 0.02}, name=("1975-76", 1))
    traduzido = traduzir(time, {"espalhamento": espalhamento}, espalhamento.loc["2016-17"])
    assert traduzido.rel_fg3a_rate == 0.0
    assert np.isclose(traduzido.rel_fg2_pct, 0.025)


def test_buraco_do_jogador_segue_o_substituto_na_proporcao_do_time():
    # Erros de dois jogadores conhecidos e de um sem o número: ele recebe a taxa do time por arremesso.
    rotacao = pd.DataFrame({"minutes": [1000.0, 1000.0, 1000.0], "fga": [500.0, 300.0, 400.0],
                            "fta": [0.0, 0.0, 0.0], "tov": [100.0, 60.0, np.nan]})
    assert np.allclose(preencher(rotacao, "tov"), [100, 60, 80])
    # Ninguém com o número (erros antes de 1977-78): proporcional ao substituto.
    rotacao["tov"] = np.nan
    erros = preencher(rotacao, "tov")
    assert np.allclose(erros / erros.sum(), np.array([500, 300, 400]) / 1200)


def test_eras_seguem_a_ordem_do_tempo():
    inicios = [inicio for inicio, _ in ERAS.values()]
    assert inicios == sorted(inicios) and inicios[0] == "1970-71"
    assert ERAS["anos 70"][1] == "1978-79" and ERAS["anos 80"][0] == "1979-80"


# Com o banco.

def test_estimativas_so_onde_a_nba_nao_registrou(dados_reais):
    estimado = dados_reais["times"].estimado
    temporada = estimado.index.get_level_values("season")
    assert (estimado[temporada == "1970-71"].str.contains("rebotes") & estimado[temporada == "1970-71"]
            .str.contains("erros")).all()
    assert (estimado[temporada >= "1985-86"] == "").all()


def test_dados_dos_anos_70_viram_numeros_sem_buracos(dados_reais):
    times = dados_reais["times"]
    antigos = times[times.index.get_level_values("season") < "1980"]
    colunas = ["pace", "ortg", "tov_pct", "orb_pct", "drb_pct", "rel_fg3_pct", "fg3a_rate", "bonus"]
    assert antigos[colunas].notna().all().all()
    assert (antigos.fg3a_rate[antigos.index.get_level_values("season") < "1979-80"] == 0).all()
