"""Calcula os quatro fatores de cada time por temporada regular e grava em fatores_time, liga e somas_time.

Os totais de cada time vêm de completar.totais_completos: nos anos 70 e no início dos 80, onde o box score tem
buracos, a proporção real dos jogos com o número (ou a estimativa, onde não há número nenhum na temporada).
Também imprime uma conferência de completude por temporada.
"""

import pandas as pd

from banco import conectar, criar_tabelas
from completar import totais_completos
from elenco import TABELA_SOMAS_TIME

SOMAS = [
    "minutes", "pts", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "tov",
    "opp_pts", "opp_fgm", "opp_fga", "opp_fg3m", "opp_fg3a", "opp_ftm", "opp_fta", "opp_oreb", "opp_dreb", "opp_tov",
]
METRICAS = [
    "pace", "ortg", "drtg", "net",
    "efg", "tov_pct", "orb_pct", "ft_rate", "fg3a_rate", "fg2_pct", "fg3_pct", "ft_pct", "fta_rate",
    "opp_efg", "opp_tov_pct", "drb_pct", "opp_ft_rate", "opp_fg3a_rate", "opp_fg2_pct", "opp_fg3_pct", "opp_fta_rate",
]


def posses(t):
    return ((t.fga - t.oreb + t.tov + 0.44 * t.fta) + (t.opp_fga - t.opp_oreb + t.opp_tov + 0.44 * t.opp_fta)) / 2


def calcular(totais):
    t = totais
    p = posses(t)
    return t.assign(
        posses=p,
        pace=p / (t.minutes / 240),
        ortg=100 * t.pts / p,
        drtg=100 * t.opp_pts / p,
        net=100 * (t.pts - t.opp_pts) / p,
        efg=(t.fgm + 0.5 * t.fg3m) / t.fga,
        tov_pct=t.tov / p,
        orb_pct=t.oreb / (t.oreb + t.opp_dreb),
        ft_rate=t.ftm / t.fga,
        fg3a_rate=t.fg3a / t.fga,
        fg2_pct=(t.fgm - t.fg3m) / (t.fga - t.fg3a),
        fg3_pct=t.fg3m / t.fg3a,
        ft_pct=t.ftm / t.fta,
        fta_rate=t.fta / t.fga,
        opp_efg=(t.opp_fgm + 0.5 * t.opp_fg3m) / t.opp_fga,
        opp_tov_pct=t.opp_tov / p,
        drb_pct=t.dreb / (t.dreb + t.opp_oreb),
        opp_ft_rate=t.opp_ftm / t.opp_fga,
        opp_fg3a_rate=t.opp_fg3a / t.opp_fga,
        opp_fg2_pct=(t.opp_fgm - t.opp_fg3m) / (t.opp_fga - t.opp_fg3a),
        opp_fg3_pct=t.opp_fg3m / t.opp_fg3a,
        opp_fta_rate=t.opp_fta / t.opp_fga,
    )


def vantagem_de_mando(jogos, ritmo_da_liga):
    """Saldo do mandante a cada 100 posses. Onde algum jogo não tem os erros ou rebotes ofensivos, as posses
    dos jogos em casa saem do ritmo da liga (posses por 48 minutos) e dos minutos jogados."""
    em_casa = jogos[(jogos.is_home == 1) & (jogos.is_neutral == 0)]
    totais = em_casa.groupby("season")[SOMAS].sum()
    completo = em_casa[["fga", "oreb", "tov", "opp_fga", "opp_oreb", "opp_tov"]].notna().all(axis=1).groupby(
        em_casa.season).all()
    aproximadas = totais.minutes / 240 * ritmo_da_liga.reindex(totais.index)
    posses_em_casa = posses(totais).where(completo, aproximadas)
    return (100 * (totais.pts - totais.opp_pts) / posses_em_casa).rename("mando").reset_index()


def montar_fatores(conexao, jogos=None):
    """Fatores de cada time e médias da liga; jogos (linhas de vw_confrontos) troca o que vem do banco."""
    if jogos is None:
        jogos = pd.read_sql("SELECT * FROM vw_confrontos WHERE season_type = 'regular'", conexao)
    nomes = jogos.groupby(["season", "team_id"]).agg(
        team_abbreviation=("team_abbreviation", "last"), team_name=("team_name", "last"), vitorias=("won", "sum"))
    times = calcular(nomes.join(totais_completos(jogos)).reset_index())

    # Força dos adversários enfrentados: média do saldo de cada um, jogo a jogo.
    saldo = times.set_index(["season", "team_id"]).net
    jogos["saldo_adversario"] = saldo.reindex(pd.MultiIndex.from_arrays([jogos.season, jogos.opp_team_id])).values
    times = times.merge(jogos.groupby(["season", "team_id"]).saldo_adversario.mean().rename("sos").reset_index())
    times["net_adj"] = times.net + times.sos

    # Média da liga: calculada sobre os totais da liga, não como média simples dos times.
    liga = calcular(times.groupby("season")[SOMAS].sum().reset_index())[["season", *METRICAS]]
    liga = liga.merge(vantagem_de_mando(jogos, liga.set_index("season").pace), on="season")
    times = times.merge(liga[["season", *METRICAS]].add_prefix("liga_").rename(columns={"liga_season": "season"}), on="season")
    for metrica in METRICAS:
        times[f"rel_{metrica}"] = times[metrica] - times[f"liga_{metrica}"]
    return times, liga


def conferir(conexao, times, liga):
    linhas_por_jogo = pd.read_sql(
        "SELECT g.season, g.season_type, COUNT(t.team_id) AS linhas FROM games g "
        "LEFT JOIN team_games t USING (game_id) GROUP BY g.game_id", conexao
    )
    incompletos = linhas_por_jogo[linhas_por_jogo.linhas != 2]
    print(f"Jogos sem exatamente 2 times: {len(incompletos)}")

    zerados = pd.read_sql(
        "SELECT COUNT(*) AS n FROM team_games WHERE fga = 0 OR minutes < 240 OR (oreb = 0 AND dreb = 0)", conexao
    ).n[0]
    print(f"Linhas de time com box score suspeito (sem arremessos, rebotes ou com menos de 240 min): {zerados}")
    estimados = times[times.estimado != ""].groupby(["season", "estimado"]).size().rename("times")
    print("Times com estimativa (completar.py); nos outros, só número real ou proporção real:")
    print(estimados.to_string() + "\n")

    playoffs = pd.read_sql(
        "SELECT season, COUNT(*) AS jogos_playoffs FROM games WHERE season_type = 'playoffs' GROUP BY season", conexao
    )
    resumo = (
        times.groupby("season")
        .agg(times=("team_id", "size"), jogos_min=("jogos", "min"), jogos_max=("jogos", "max"),
             box_completo=("jogos_completos", "mean"))
        .reset_index()
        .merge(playoffs, on="season", how="left")
        .merge(liga[["season", "pace", "ortg", "efg", "fg3a_rate", "orb_pct", "ft_rate", "tov_pct", "mando"]], on="season")
    )
    print(resumo.to_string(index=False, float_format=lambda x: f"{x:.3f}"))

    aproveitamento = times.vitorias / times.jogos
    print(f"\nCorrelação saldo por 100 posses x aproveitamento: {times.net.corr(aproveitamento):.3f}")


def main():
    conexao = conectar()
    try:
        criar_tabelas(conexao)
        times, liga = montar_fatores(conexao)
        times.to_sql("fatores_time", conexao, if_exists="replace", index=False)
        liga.to_sql("liga", conexao, if_exists="replace", index=False)
        times[["season", "team_id", "ast", "stl", "blk", "pf", "jogos"]].to_sql(
            TABELA_SOMAS_TIME, conexao, if_exists="replace", index=False)
        conferir(conexao, times, liga)
    finally:
        conexao.close()


if __name__ == "__main__":
    main()
