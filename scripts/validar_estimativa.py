"""Confere a estimativa dos anos 70 (completar.py) onde a resposta é conhecida.

Apaga de propósito, de 1975-76 a 1978-79, os números que faltam em 1970-71 (rebotes ofensivos e defensivos, erros,
roubos e tocos, dos dois times de cada jogo), estima do mesmo jeito que em 1970-71 e compara com os números reais:
1. os fatores de cada time (erros por posse, rebote ofensivo e defensivo, ritmo);
2. a chance prevista em cada série de playoff dessas temporadas, com os fatores reais e com os estimados.

Uso: .venv\\Scripts\\python scripts\\validar_estimativa.py
"""

import numpy as np
import pandas as pd

from banco import conectar
from eras import SEM_LINHA_DE_3, ler_fatores
from quatro_fatores import montar_fatores
from series_reais import montar_series
from simulador import simular_series

TEMPORADAS = ["1975-76", "1976-77", "1977-78", "1978-79"]
APAGAR = ["oreb", "dreb", "tov", "stl", "blk"]
COMPARAR = ["rel_tov_pct", "rel_opp_tov_pct", "rel_orb_pct", "rel_drb_pct", "rel_pace", "net"]
SIMULACOES = 2000


def fatores_com_apagados(conexao):
    jogos = pd.read_sql("SELECT * FROM vw_confrontos WHERE season_type = 'regular'", conexao)
    apagar = jogos.season.isin(TEMPORADAS)
    for coluna in APAGAR:
        jogos.loc[apagar, [coluna, f"opp_{coluna}"]] = np.nan
    times, liga = montar_fatores(conexao, jogos)
    times, liga = times.set_index(["season", "team_id"]), liga.set_index("season")
    colunas_de_3 = [*SEM_LINHA_DE_3, *(f"{p}{m}" for p in ("liga_", "rel_") for m in SEM_LINHA_DE_3)]
    return times.fillna({c: 0.0 for c in colunas_de_3}), liga.fillna({c: 0.0 for c in SEM_LINHA_DE_3})


def comparar_fatores(reais, estimados):
    linhas = []
    for coluna in COMPARAR:
        r, e = reais[coluna], estimados[coluna]
        linhas.append({"fator": coluna, "correlacao": r.corr(e), "erro_medio": (r - e).abs().mean(),
                       "espalhamento_real": r.std()})
    return pd.DataFrame(linhas).set_index("fator")


def prever(series, times, liga, forca, pesos):
    chances = []
    for i, s in series.iterrows():
        a, b = times.loc[(s.season, s.mando)].copy(), times.loc[(s.season, s.outro)].copy()
        a["bonus"] = forca.bonus[(s.season, s.mando)] + pesos.peso_desgaste * s.jogos_po_mando
        b["bonus"] = forca.bonus[(s.season, s.outro)] + pesos.peso_desgaste * s.jogos_po_outro
        r = simular_series(a, b, liga.loc[s.season], n=SIMULACOES, formato=s.formato, neutro=s.neutro,
                           peso_mando=pesos.peso_mando, seed=i)
        chances.append(r["chance_a"])
    return np.array(chances)


def main():
    conexao = conectar()
    try:
        reais, liga_real = ler_fatores(conexao)
        forca = pd.read_sql("SELECT * FROM forca_time", conexao).set_index(["season", "team_id"])
        pesos = pd.read_sql("SELECT * FROM pesos_forca", conexao).iloc[0]
        series = montar_series(conexao)
        estimados, liga_estimada = fatores_com_apagados(conexao)
    finally:
        conexao.close()

    no_teste = reais.index.get_level_values("season").isin(TEMPORADAS)
    reais, estimados = reais[no_teste], estimados.loc[reais[no_teste].index]
    print(f"Times: {len(reais)} ({TEMPORADAS[0]} a {TEMPORADAS[-1]}), com {', '.join(APAGAR)} apagados e estimados\n")
    print("Fatores de cada time (relativos à média da liga), real x estimado:")
    print(comparar_fatores(reais, estimados).round(4).to_string())

    liga_cols = ["pace", "tov_pct", "orb_pct"]
    print("\nMédia da liga, real x estimada:")
    print(pd.concat([liga_real.loc[TEMPORADAS, liga_cols].add_suffix("_real"),
                     liga_estimada.loc[TEMPORADAS, liga_cols].add_suffix("_est")], axis=1).round(3).to_string())

    series = series[series.season.isin(TEMPORADAS)].reset_index(drop=True)
    chance_real = prever(series, reais, liga_real, forca, pesos)
    chance_estimada = prever(series, estimados, liga_estimada, forca, pesos)
    venceu_mando = (series.vencedor == series.mando).to_numpy()
    print(f"\nSéries de playoff: {len(series)}")
    print(f"Acerto com os fatores reais:     {100 * np.mean((chance_real >= 0.5) == venceu_mando):.1f}%")
    print(f"Acerto com os fatores estimados: {100 * np.mean((chance_estimada >= 0.5) == venceu_mando):.1f}%")
    print(f"Mesma escolha de favorito:       {100 * np.mean((chance_real >= 0.5) == (chance_estimada >= 0.5)):.1f}%")
    print(f"Diferença média na chance:       {100 * np.mean(np.abs(chance_real - chance_estimada)):.1f} pontos percentuais")


if __name__ == "__main__":
    main()
