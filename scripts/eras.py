"""Eras: ambiente médio de cada década e tradução dos times para ele.

Um time leva para a outra era a sua posição relativa (escore z): quem era o 2º que mais chutava de 3
continua sendo o 2º. Isso previu melhor que manter a diferença absoluta nas mudanças reais de ambiente.

As eras seguem as regras, não o calendário: os anos 70 vão até 1978-79, a última temporada sem linha de 3, e os
anos 80 começam em 1979-80, a primeira com ela. Sem linha de 3 não há aproveitamento de 3 (0 de 0): para o modelo
o aproveitamento fica 0 e o espalhamento entre os times também. Um time dos anos 70 levado para outra era chuta de 3
como um time médio dela (sem informação, fica no meio); qualquer time levado para os anos 70 não chuta de 3.
"""

import pandas as pd

ERAS = {
    "anos 70": ("1970-71", "1978-79"),
    "anos 80": ("1979-80", "1989-90"),
    "anos 90": ("1990-91", "1999-00"),
    "anos 2000": ("2000-01", "2009-10"),
    "anos 2010": ("2010-11", "2019-20"),
    "anos 2020": ("2020-21", "2025-26"),
}
METRICAS = [
    "pace", "tov_pct", "opp_tov_pct", "fta_rate", "opp_fta_rate", "fg3a_rate", "opp_fg3a_rate",
    "fg2_pct", "opp_fg2_pct", "fg3_pct", "opp_fg3_pct", "ft_pct", "orb_pct", "drb_pct",
]


SEM_LINHA_DE_3 = ["fg3_pct", "opp_fg3_pct"]


def ler_fatores(conexao):
    """(fatores_time, liga) prontos para o simulador.

    Antes de 1979-80 o aproveitamento de 3 é 0 de 0 tentativas (NaN no banco): aqui vira 0, que com 0 tentativas
    não muda nada. Sem isso o NaN se espalha pela simulação e nenhum arremesso cai.
    """
    times = pd.read_sql("SELECT * FROM fatores_time", conexao).set_index(["season", "team_id"])
    liga = pd.read_sql("SELECT * FROM liga", conexao).set_index("season")
    colunas_de_3 = [*SEM_LINHA_DE_3, *(f"{p}{m}" for p in ("liga_", "rel_") for m in SEM_LINHA_DE_3)]
    times[colunas_de_3] = times[colunas_de_3].fillna(0.0)
    liga[SEM_LINHA_DE_3] = liga[SEM_LINHA_DE_3].fillna(0.0)
    return times, liga


def carregar(conexao):
    times, liga = ler_fatores(conexao)
    forca = pd.read_sql("SELECT season, team_id, forca, bonus FROM forca_time", conexao).set_index(["season", "team_id"])
    pesos = pd.read_sql("SELECT * FROM pesos_forca", conexao).iloc[0]
    espalhamento = times.groupby("season")[[f"rel_{m}" for m in METRICAS]].std().fillna(0.0)
    return {"times": times.join(forca), "liga": liga, "pesos": pesos, "espalhamento": espalhamento}


def temporadas_da_era(dados, era):
    if era in ERAS:
        inicio, fim = ERAS[era]
        return [s for s in dados["liga"].index if inicio <= s <= fim]
    return [era]


def ambiente(dados, era):
    """Médias da liga e espalhamento entre times de uma era (nome da década ou uma temporada)."""
    temporadas = temporadas_da_era(dados, era)
    return dados["liga"].loc[temporadas].mean(), dados["espalhamento"].loc[temporadas].mean()


def traduzir(time, dados, espalhamento_destino):
    traduzido = time.copy()
    origem = dados["espalhamento"].loc[time.name[0]]
    for coluna in origem.index:
        # Sem espalhamento na origem (bola de 3 antes de 1979-80) o time fica na média da era de destino.
        escala = espalhamento_destino[coluna] / origem[coluna] if origem[coluna] > 0 else 0.0
        traduzido[coluna] = time[coluna] * escala
    return traduzido
