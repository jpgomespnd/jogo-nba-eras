import numpy as np
import pandas as pd

from temporadas import nome_temporada

# Finais em 2-3-2 de 1984-85 a 2012-13; antes e depois, 2-2-1-1-1.
PRIMEIRA_FINAL_2_3_2 = "1984-85"
ULTIMA_FINAL_2_3_2 = "2012-13"
# Vitórias para fechar a série: melhor de 3 (primeira rodada de 1974-75 a 1982-83), de 5 ou de 7.
MELHOR_DE = {2: 3, 3: 5, 4: 7}


def temporada_anterior(temporada):
    return nome_temporada(int(temporada[:4]) - 1)


def campeoes(series):
    """(temporada, team_id) de quem venceu a final de cada temporada."""
    finais = series[series.final]
    return set(zip(finais.season, finais.vencedor.astype(int)))


def montar_series(conexao):
    """Uma linha por série de playoff: quem tinha o mando, quem venceu, formato e duração."""
    jogos = pd.read_sql(
        "SELECT season, game_id, game_date, is_neutral, team_id, opp_team_id, is_home, won "
        "FROM vw_confrontos WHERE season_type = 'playoffs'",
        conexao,
    )
    jogos["par"] = list(zip(jogos[["team_id", "opp_team_id"]].min(axis=1), jogos[["team_id", "opp_team_id"]].max(axis=1)))
    jogos = jogos.sort_values(["game_date", "game_id"])

    series = []
    for (temporada, par), grupo in jogos.groupby(["season", "par"], sort=False):
        vitorias = grupo[grupo.won == 1].team_id.value_counts()
        primeiro_jogo = grupo[grupo.game_id == grupo.game_id.iloc[0]]
        com_mando = primeiro_jogo[primeiro_jogo.is_home == 1].team_id
        mando = int(com_mando.iloc[0]) if len(com_mando) else par[0]
        series.append({
            "season": temporada,
            "inicio": grupo.game_date.min(),
            "mando": mando,
            "outro": par[1] if mando == par[0] else par[0],
            "vencedor": int(vitorias.index[0]),
            "jogos": grupo.game_id.nunique(),
            "melhor_de": MELHOR_DE[vitorias.max()],
            "neutro": bool(grupo.is_neutral.all()),
        })
    series = pd.DataFrame(series)
    final = series.groupby("season").inicio.transform("max") == series.inicio
    series["final"] = final

    # Desgaste: jogos de playoff que cada time já tinha disputado antes da série.
    datas = jogos.groupby(["season", "team_id"]).game_date.agg(list)
    for papel in ("mando", "outro"):
        series[f"jogos_po_{papel}"] = [
            sum(d < inicio for d in datas[(s, t)]) for s, t, inicio in zip(series.season, series[papel], series.inicio)
        ]
    series["formato"] = np.select(
        [series.melhor_de == 3, series.melhor_de == 5,
         final & (series.season >= PRIMEIRA_FINAL_2_3_2) & (series.season <= ULTIMA_FINAL_2_3_2)],
        ["1-1-1", "2-2-1", "2-3-2"], "2-2-1-1-1"
    )
    return series
