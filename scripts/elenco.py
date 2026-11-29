"""Rotação de cada time-temporada: quem joga, quantos minutos e a participação em cada estatística.

É a versão "saudável" do time: os jogadores que terminaram a temporada nele (quem foi trocado sai),
com os minutos médios dos jogos em que estiveram em quadra, ajustados para 240 minutos por jogo.
"""

import numpy as np
import pandas as pd

TAMANHO_ROTACAO = 10
MINIMO_JOGOS = 10
# Minutos nos playoffs e nos jogos decisivos (um time pode ser eliminado) em relação à temporada regular,
# por posição na rotação. Medidos em todos os jogos de playoff desde 1990-91.
FATOR_MINUTOS = {
    "regular": [1.0] * 10,
    "playoffs": [1.07, 1.06, 1.06, 1.02, 0.99, 0.93, 0.87, 0.84, 0.79, 0.72],
    "decisivo": [1.10, 1.09, 1.08, 1.05, 1.00, 0.93, 0.90, 0.82, 0.81, 0.72],
}
# Encolhimento do aproveitamento individual para a média do time (em tentativas).
ENCOLHER_2, ENCOLHER_3, ENCOLHER_LL = 100, 60, 40
TAXAS = ["fg2a", "fg3a", "fta", "tov", "oreb", "dreb", "ast", "stl", "blk", "pf"]

CONSULTA_JOGADORES = """
SELECT p.player_id, p.player_name, p.team_id, g.game_date, p.minutes, p.pts,
       p.fgm, p.fga, p.fg3m, p.fg3a, p.ftm, p.fta, p.oreb, p.dreb, p.ast, p.stl, p.blk, p.tov, p.pf
FROM player_games p JOIN games g USING (game_id)
WHERE g.season = ? AND g.season_type = 'regular'
"""

# Somas de cada time na temporada regular. O banco enxuto guarda o resultado pronto na tabela TABELA_SOMAS_TIME.
CONSULTA_SOMAS_TIME = """
SELECT g.season, t.team_id, SUM(t.ast) AS ast, SUM(t.stl) AS stl, SUM(t.blk) AS blk, SUM(t.pf) AS pf, COUNT(*) AS jogos
FROM team_games t JOIN games g USING (game_id)
WHERE g.season_type = 'regular'
GROUP BY g.season, t.team_id
"""


ESTATISTICAS = ["minutes", "pts", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "ast", "stl", "blk", "tov",
                "pf"]
# Tabelas do banco enxuto (scripts/banco_enxuto.py): somar_jogadores de todas as temporadas e CONSULTA_SOMAS_TIME.
TABELA_SOMAS = "somas_jogador"
TABELA_SOMAS_TIME = "somas_time"


def tem_tabela(conexao, nome):
    return conexao.execute("SELECT 1 FROM sqlite_master WHERE name = ?", (nome,)).fetchone() is not None


def somar_jogadores(jogos_temporada):
    """Uma linha por jogador e time na temporada: jogos, somas das estatísticas e se ele foi trocado depois."""
    somas = jogos_temporada.groupby(["team_id", "player_id", "player_name"]).agg(
        jogos=("minutes", "size"), ultimo_jogo=("game_date", "max"), **{c: (c, "sum") for c in ESTATISTICAS}
    ).reset_index()
    # Trocado: jogou por outro time depois do último jogo por este.
    ultimo_na_temporada = jogos_temporada.groupby("player_id").game_date.max()
    somas["trocado"] = somas.ultimo_jogo < somas.player_id.map(ultimo_na_temporada)
    return somas.drop(columns="ultimo_jogo")


def carregar_somas(conexao, temporada):
    """somar_jogadores da temporada: pronto no banco enxuto ou calculado jogo a jogo no banco completo."""
    if tem_tabela(conexao, TABELA_SOMAS):
        return pd.read_sql(f"SELECT * FROM {TABELA_SOMAS} WHERE season = ?", conexao, params=(temporada,)).drop(
            columns="season").astype({"trocado": bool})
    return somar_jogadores(pd.read_sql(CONSULTA_JOGADORES, conexao, params=(temporada,)))


def rotacao(somas, team_id):
    """Os 10 com mais minutos por jogo; somas vem de somar_jogadores (ou carregar_somas)."""
    do_time = somas[(somas.team_id == team_id) & (somas.jogos >= MINIMO_JOGOS) & ~somas.trocado & (somas.minutes > 0)]
    do_time = do_time.drop(columns=["team_id", "trocado"]).assign(mpg=lambda r: r.minutes / r.jogos)
    return do_time.nlargest(TAMANHO_ROTACAO, "mpg").reset_index(drop=True)


def distribuir_minutos(mpg, contexto="playoffs", total=240.0):
    """Aplica o fator do contexto a cada posição; os principais mantêm seus minutos e a rotação encurta até fechar 240."""
    ordem = np.argsort(-mpg)
    alvo = np.zeros_like(mpg, dtype=float)
    alvo[ordem] = mpg[ordem] * np.array(FATOR_MINUTOS[contexto][:len(mpg)])
    alvo = np.minimum(alvo, 48.0)
    if alvo.sum() <= total:
        return alvo * total / alvo.sum()
    minutos = np.zeros_like(alvo)
    restante = total
    for i in ordem:
        minutos[i] = min(alvo[i], restante)
        restante -= minutos[i]
    return minutos


def montar_elenco(conexao, temporada, team_id, somas=None, contexto="playoffs"):
    if somas is None:
        somas = carregar_somas(conexao, temporada)
    r = rotacao(somas, team_id)
    r["fg2a"] = r.fga - r.fg3a
    r["fg2m"] = r.fgm - r.fg3m
    r["minutos"] = distribuir_minutos(r.mpg.to_numpy(), contexto)
    r = r[r.minutos >= 1].reset_index(drop=True)
    pesos = {taxa: (r[taxa] / r.minutes * r.minutos).to_numpy() for taxa in TAXAS}

    # Aproveitamento relativo à média do time, encolhido para 1 quando há poucas tentativas.
    # Normalizado pelo volume de cada um, para o aproveitamento do time continuar o mesmo.
    def relativo(acertos, tentativas, k, peso):
        media = acertos.sum() / max(tentativas.sum(), 1)
        rel = ((acertos + k * media) / (tentativas + k) / media).to_numpy()
        return rel / (np.sum(rel * peso) / np.sum(peso)) if np.sum(peso) > 0 else np.ones(len(rel))

    return {
        "jogadores": r[["player_id", "player_name", "jogos", "mpg", "minutos"]],
        "pesos": pesos,
        "rel_2": relativo(r.fg2m, r.fg2a, ENCOLHER_2, pesos["fg2a"]),
        "rel_3": relativo(r.fg3m, r.fg3a, ENCOLHER_3, pesos["fg3a"]),
        "rel_ll": relativo(r.ftm, r.fta, ENCOLHER_LL, pesos["fta"]),
    }


def taxas_do_time(conexao, temporada, team_id, fatores):
    """Taxas de eventos que não estão nos quatro fatores: assistências, roubos, tocos e faltas."""
    origem = TABELA_SOMAS_TIME if tem_tabela(conexao, TABELA_SOMAS_TIME) else f"({CONSULTA_SOMAS_TIME})"
    time = pd.read_sql(f"SELECT * FROM {origem} WHERE season = ? AND team_id = ?", conexao,
                       params=(temporada, int(team_id))).iloc[0]
    f = fatores.loc[(temporada, team_id)]
    return {
        "assistencia_por_cesta": float(time.ast / f.fgm),
        "roubo_por_desperdicio": float(time.stl / f.opp_tov),
        "toco_por_erro": float(time.blk / (f.opp_fga - f.opp_fgm)),
        "faltas_extras_por_posse": float(max(0.0, (time.pf - f.opp_fta / 2) / time.jogos) / f.pace),
    }


def escolher(pesos, rng, excluir=None):
    p = np.asarray(pesos, dtype=float).copy()
    if excluir is not None:
        p[excluir] = 0.0
    total = p.sum()
    if total <= 0:
        return None
    return int(rng.choice(p.size, p=p / total))
