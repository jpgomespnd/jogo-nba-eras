"""Totais de temporada de cada time quando o box score jogo a jogo tem buracos (anos 70 e início dos anos 80).

O banco guarda só o que a NBA registrou (o resto é NULL). Para os quatro fatores, porém, cada time precisa dos
totais da temporada inteira. Eles saem em dois passos, nesta ordem:

1. Proporção real (de 1971-72 a 1984-85, onde o número existe em parte dos jogos): a taxa medida nos jogos que têm
   o número vale para a temporada inteira. Ex.: rebotes ofensivos por arremesso errado nos jogos com o número,
   vezes os arremessos errados de todos os jogos. É uma amostra real (40% a 99% dos jogos), nada é inventado.
2. Estimativa (só onde a NBA não registrou nada na temporada: rebotes ofensivo e defensivo de 1970-71 a 1972-73,
   erros em 1970-71 e 1974-75, roubos e tocos de 1970-71 a 1972-73, e poucos times do início dos anos 80 com menos
   de MINIMO_JOGOS jogos registrados). Fica só aqui, no nível do time e para o
   simulador; o banco continua com NULL. Como estima:
   - nível da liga: a média das temporadas reais mais próximas (até 2 de cada lado);
   - rebotes: quem pega mais rebotes no total (e erra menos arremessos) pega mais rebotes ofensivos. A relação
     (regressão) é medida nos times de 1973-74 a 1989-90 que têm o número;
   - erros: as posses dos dois times num jogo são quase iguais, então a diferença entre os erros de um time e os do
     adversário sai dos números conhecidos (arremessos, rebotes ofensivos e lances livres). A relação entre essa
     diferença e os erros de cada lado também é medida em 1973-74 a 1989-90;
   - tentativas de 3 (dois times em 1984-85): bolas de 3 certas / aproveitamento de 3 da liga na temporada;
   - roubos e tocos: a taxa média da liga (roubos por posse do adversário, tocos por arremesso errado do adversário).

A coluna "estimado" de fatores_time diz o que foi estimado em cada time (vazia quando nada foi).
"""

import numpy as np
import pandas as pd

CHAVES = ["season", "team_id"]
# Abaixo disso a amostra é pequena demais e a estatística conta como não registrada na temporada.
MINIMO_JOGOS = 10
# Temporadas usadas para medir as relações da estimativa (as que têm os números, com as mesmas regras da época).
TREINO = ("1973-74", "1989-90")
VIZINHAS = 2


def _erros(t, lado=""):
    return t[f"{lado}fga"] - t[f"{lado}fgm"]


# Estatística: exposição (o que a taxa multiplica). A ordem importa: fga vem antes de quem depende dele.
PROPORCOES = {
    "fga": lambda t: t.fgm,
    "opp_fga": lambda t: t.opp_fgm,
    "fg3a": lambda t: t.fga,
    "fg3m": lambda t: t.fga,
    "opp_fg3a": lambda t: t.opp_fga,
    "opp_fg3m": lambda t: t.opp_fga,
    "oreb": _erros,
    "opp_dreb": _erros,
    "dreb": lambda t: _erros(t, "opp_"),
    "opp_oreb": lambda t: _erros(t, "opp_"),
    "reb": lambda t: _erros(t) + _erros(t, "opp_"),
    "opp_reb": lambda t: _erros(t) + _erros(t, "opp_"),
    "tov": lambda t: t.fga + 0.44 * t.fta,
    "opp_tov": lambda t: t.opp_fga + 0.44 * t.opp_fta,
    "ast": lambda t: t.fgm,
    "stl": lambda t: t.opp_fga + 0.44 * t.opp_fta,
    "blk": lambda t: _erros(t, "opp_"),
    "pf": lambda t: t.opp_fga + 0.44 * t.opp_fta,
}
SEMPRE = ["minutes", "pts", "fgm", "ftm", "fta", "opp_pts", "opp_fgm", "opp_ftm", "opp_fta"]


def proporcao_real(jogos):
    """Totais da temporada por time; onde há buracos, a taxa dos jogos com o número vezes a exposição total.

    Temporadas sem buracos dão exatamente a soma. Devolve (totais, jogos com o número de cada estatística).
    """
    grupos = [jogos.season, jogos.team_id]
    totais = jogos.groupby(grupos)[SEMPRE].sum()
    totais["jogos"] = jogos.groupby(grupos).size()
    cobertura = pd.DataFrame(index=totais.index)
    for estat, exposicao in PROPORCOES.items():
        e = exposicao(jogos)
        conhecido = jogos[estat].notna() & e.notna()
        n = conhecido.groupby(grupos).sum()
        soma = jogos[estat].where(conhecido).groupby(grupos).sum()
        taxa = soma / e.where(conhecido).groupby(grupos).sum()
        cheio = n == totais.jogos
        # Com o jogo inteiro registrado, vale a soma (as temporadas de 1985-86 em diante não mudam nada).
        totais[estat] = np.where(cheio, soma, np.where(n >= MINIMO_JOGOS, taxa * exposicao(totais), np.nan))
        cobertura[estat] = n
    return totais, cobertura


def _marcar(estimado, falta, nome):
    for chave in estimado.index[falta]:
        estimado[chave] = [*estimado[chave], nome]


def _relativo(valores):
    return valores - valores.groupby(level="season").transform("mean")


def _nivel_por_temporada(real):
    """Valor da liga por temporada; onde falta, a média das temporadas com o número mais próximas."""
    temporadas = sorted(real.index)
    conhecidas = [s for s in temporadas if pd.notna(real[s])]
    nivel = real.copy()
    for i, s in enumerate(temporadas):
        if pd.isna(real[s]):
            perto = sorted(conhecidas, key=lambda k: abs(temporadas.index(k) - i))[:VIZINHAS]
            nivel[s] = real[perto].mean()
    return nivel


def _no_treino(t):
    temporada = t.index.get_level_values("season")
    return (temporada >= TREINO[0]) & (temporada <= TREINO[1])


def _regressao(x, y):
    """Coeficientes de y relativo (à média da temporada) contra as colunas de x relativas, nos times de TREINO."""
    usar = _no_treino(x) & x.notna().all(axis=1) & y.notna()
    coeficientes, *_ = np.linalg.lstsq(_relativo(x[usar]).values, _relativo(y[usar]).values, rcond=None)
    return coeficientes


def estimar_rebotes(t, estimado):
    falta = t[["oreb", "dreb", "opp_oreb", "opp_dreb"]].isna().any(axis=1)
    if not falta.any():
        return
    erros, erros_adv = _erros(t), _erros(t, "opp_")
    x = pd.DataFrame({"rebotes": t.reb / (t.reb + t.opp_reb), "erros": erros / (erros + erros_adv)})
    orb = t.oreb / (t.oreb + t.opp_dreb)
    drb = t.dreb / (t.dreb + t.opp_oreb)
    liga_orb = (t.oreb.groupby(level="season").sum(min_count=1)
                / (t.oreb + t.opp_dreb).groupby(level="season").sum(min_count=1))
    nivel_orb = _nivel_por_temporada(liga_orb)
    temporadas = t.index.get_level_values("season")
    rel_x = _relativo(x)
    orb_est = nivel_orb.reindex(temporadas).values + rel_x.values @ _regressao(x, orb)
    drb_est = 1 - nivel_orb.reindex(temporadas).values + rel_x.values @ _regressao(x, drb)
    # Rebotes dos arremessos errados de cada lado, proporcionais aos erros.
    total = t.reb + t.opp_reb
    do_time = total * erros / (erros + erros_adv)
    do_adv = total - do_time
    t.loc[falta, "oreb"] = (orb_est * do_time)[falta]
    t.loc[falta, "opp_dreb"] = ((1 - orb_est) * do_time)[falta]
    t.loc[falta, "dreb"] = (drb_est * do_adv)[falta]
    t.loc[falta, "opp_oreb"] = ((1 - drb_est) * do_adv)[falta]
    _marcar(estimado, falta, "rebotes")


def estimar_erros(t, estimado):
    falta = t[["tov", "opp_tov"]].isna().any(axis=1)
    if not falta.any():
        return
    base, base_adv = t.fga - t.oreb + 0.44 * t.fta, t.opp_fga - t.opp_oreb + 0.44 * t.opp_fta
    posses_reais = (base + t.tov + base_adv + t.opp_tov) / 2
    liga = t.tov.groupby(level="season").sum(min_count=1) / posses_reais.groupby(level="season").sum(min_count=1)
    nivel = _nivel_por_temporada(liga).reindex(t.index.get_level_values("season")).values
    # Posses sem os erros: (base média) / (1 - erros por posse da liga).
    posses = (base + base_adv) / 2 / (1 - nivel)
    diferenca = pd.DataFrame({"d": (base_adv - base) / posses})
    for estat, real in (("tov", t.tov / posses_reais), ("opp_tov", t.opp_tov / posses_reais)):
        taxa = nivel + _relativo(diferenca).values @ _regressao(diferenca, real)
        t.loc[falta, estat] = (taxa * posses)[falta]
    _marcar(estimado, falta, "erros")


def estimar_tentativas_de_3(t, estimado):
    """Bolas de 3 certas existem sempre; onde faltam as tentativas, certas / aproveitamento da liga na temporada."""
    for lado in ("", "opp_"):
        falta = t[f"{lado}fg3a"].isna()
        if not falta.any():
            continue
        liga = t[f"{lado}fg3m"].where(~falta).groupby(level="season").sum() / t[f"{lado}fg3a"].groupby(
            level="season").sum()
        aproveitamento = liga.reindex(t.index.get_level_values("season")).values
        t.loc[falta, f"{lado}fg3a"] = (t[f"{lado}fg3m"] / aproveitamento)[falta].round()
        _marcar(estimado, falta, "tentativas de 3")


def estimar_roubos_e_tocos(t, estimado):
    for estat in ("stl", "blk"):
        falta = t[estat].isna()
        if not falta.any():
            continue
        exposicao = PROPORCOES[estat](t)
        liga = t[estat].groupby(level="season").sum(min_count=1) / exposicao.where(t[estat].notna()).groupby(
            level="season").sum(min_count=1)
        nivel = _nivel_por_temporada(liga).reindex(t.index.get_level_values("season")).values
        t.loc[falta, estat] = (nivel * exposicao)[falta]
        _marcar(estimado, falta, "roubos" if estat == "stl" else "tocos")


def totais_completos(jogos):
    """Totais de temporada de cada time (season, team_id), com a coluna "estimado" e "jogos_completos".

    jogos: linhas de vw_confrontos (um time por jogo, com o adversário ao lado).
    """
    totais, cobertura = proporcao_real(jogos)
    estimado = pd.Series([[] for _ in range(len(totais))], index=totais.index)
    estimar_tentativas_de_3(totais, estimado)
    estimar_rebotes(totais, estimado)
    estimar_erros(totais, estimado)
    estimar_roubos_e_tocos(totais, estimado)
    totais["estimado"] = estimado.map(", ".join)
    # Jogos com o box score inteiro (rebote ofensivo e erros dos dois lados).
    totais["jogos_completos"] = cobertura[["oreb", "opp_oreb", "tov", "opp_tov"]].min(axis=1)
    return totais
