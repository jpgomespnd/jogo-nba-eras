"""Checagens de coerência das eras com os times reais (as de scripts/testes_eras.py).

Precisam do banco (o completo ou o enxuto de deploy/): sem nenhum dos dois, são puladas.
"""

from confronto import simular_confronto
from eras import ERAS, METRICAS
from testes_eras import saldos_por_era

BULLS_96, WARRIORS_17 = ("1995-96", 1610612741), ("2016-17", 1610612744)


def test_time_real_contra_ele_mesmo_da_50(dados_reais):
    for chave in (BULLS_96, WARRIORS_17):
        time = dados_reais["times"].loc[chave]
        for era in ERAS:
            r = simular_confronto(dados_reais, time, time, era, mando="neutro", n=4000, seed=1)
            assert abs(r["chance_a"] - 0.5) < 0.02


def test_ranking_estavel_entre_eras_e_garrafao_vale_mais_nos_anos_90(dados_reais):
    saldos = saldos_por_era(dados_reais)
    correlacoes = saldos.corr(method="spearman")
    com_linha_de_3 = [era for era in ERAS if era != "anos 70"]
    assert correlacoes.loc[com_linha_de_3, com_linha_de_3].min().min() > 0.95
    # Nos anos 70 não existe a linha de 3: quem vivia dela perde terreno, e o ranking mexe mais (mas pouco).
    assert correlacoes.min().min() > 0.9

    times = dados_reais["times"]
    z = times[[f"rel_{m}" for m in METRICAS]] / dados_reais["espalhamento"].reindex(times.index.get_level_values(0)).values
    ganho_indo_para_2020 = saldos["anos 2020"] - saldos["anos 90"]
    assert z["rel_fg2_pct"].corr(ganho_indo_para_2020) < 0
    assert z["rel_fg3a_rate"].corr(saldos["anos 70"] - saldos["anos 2020"]) < 0
