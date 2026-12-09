"""Rotação de cada time-temporada: quem joga, quantos minutos e a participação em cada estatística.

É a versão "saudável" do time: os jogadores que terminaram a temporada nele (quem foi trocado sai),
com os minutos médios dos jogos em que estiveram em quadra, ajustados para 240 minutos por jogo.

Nos anos 70 e no início dos 80 o box score dos jogadores tem buracos (minutos, rebotes, roubos, tocos, erros).
Cada jogador usa a taxa por minuto dos jogos em que o número existe; jogos sem os minutos ficam de fora. Onde o
número não existe na temporada (erros antes de 1977-78, roubos e tocos antes de 1973-74), a divisão entre os
jogadores segue um substituto (SUBSTITUTOS): é só a escolha de quem fez o lance simulado, nada vai para o banco.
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
       p.fgm, p.fga, p.fg3m, p.fg3a, p.ftm, p.fta, p.oreb, p.dreb, p.reb, p.ast, p.stl, p.blk, p.tov, p.pf
FROM player_games p JOIN games g USING (game_id)
WHERE g.season = ? AND g.season_type = 'regular'
"""

ESTATISTICAS = ["minutes", "pts", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "reb", "ast", "stl", "blk",
                "tov", "pf"]
COM_BURACOS = [e for e in ESTATISTICAS if e not in ("minutes", "pts")]
# Quem fica com cada lance simulado quando o número não existe na temporada (proporcional a isto).
SUBSTITUTOS = {
    "tov": lambda r: r.fga + 0.44 * r.fta,
    "oreb": lambda r: r.reb,
    "dreb": lambda r: r.reb,
    "blk": lambda r: r.reb,
}
# Tabelas: somar_jogadores de todas as temporadas (só no banco enxuto, scripts/banco_enxuto.py) e as somas de
# assistências, roubos, tocos e faltas de cada time na temporada regular (quatro_fatores.py, nos dois bancos).
TABELA_SOMAS = "somas_jogador"
TABELA_SOMAS_TIME = "somas_time"


def tem_tabela(conexao, nome):
    return conexao.execute("SELECT 1 FROM sqlite_master WHERE name = ?", (nome,)).fetchone() is not None


def somar_jogadores(jogos_temporada):
    """Uma linha por jogador e time na temporada: jogos, somas das estatísticas e se ele foi trocado depois.

    Só contam os jogos com os minutos registrados. Uma estatística que falta em parte deles vale a taxa por minuto
    dos jogos que a têm, nos minutos de todos (NaN se não existe em nenhum); sem buracos, é a soma.
    """
    chaves = ["team_id", "player_id", "player_name"]
    # Coluna toda NULL (erros nos anos 70) chega do SQLite como objeto: vira número com NaN.
    jogos_temporada = jogos_temporada.astype({c: float for c in ESTATISTICAS})
    ultimo_jogo = jogos_temporada.groupby(chaves).game_date.max()
    jogos = jogos_temporada[jogos_temporada.minutes.notna()]
    somas = jogos.groupby(chaves).agg(jogos=("minutes", "size"), minutes=("minutes", "sum"), pts=("pts", "sum"))
    for c in COM_BURACOS:
        conhecido = jogos[c].notna()
        n = conhecido.groupby([jogos[k] for k in chaves]).sum()
        soma = jogos[c].where(conhecido).groupby([jogos[k] for k in chaves]).sum()
        minutos = jogos.minutes.where(conhecido).groupby([jogos[k] for k in chaves]).sum()
        proporcao = (soma * somas.minutes / minutos).where(minutos > 0, soma)
        somas[c] = soma.where(n == somas.jogos, proporcao.where(n > 0))
    somas = somas.reset_index()
    # Trocado: jogou por outro time depois do último jogo por este.
    ultimo_na_temporada = jogos_temporada.groupby("player_id").game_date.max()
    ultimo_por_este = ultimo_jogo.reindex(pd.MultiIndex.from_frame(somas[chaves])).values
    somas["trocado"] = ultimo_por_este < somas.player_id.map(ultimo_na_temporada).values
    return somas[[*chaves, "jogos", *ESTATISTICAS, "trocado"]]


def preencher(r, coluna):
    """A coluna dos jogadores da rotação, com os buracos (NaN) cobertos pelo substituto na proporção do time."""
    valores = r[coluna]
    if valores.notna().all():
        return valores
    substituto = SUBSTITUTOS.get(coluna, lambda x: x.minutes)(r)
    substituto = substituto.where(substituto.notna(), r.minutes)
    conhecido = valores.notna()
    razao = valores[conhecido].sum() / substituto[conhecido].sum() if substituto[conhecido].sum() > 0 else 1.0
    return valores.fillna(substituto * razao)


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
    for coluna in COM_BURACOS:
        r[coluna] = preencher(r, coluna)
    r["fg2a"] = r.fga - r.fg3a
    r["fg2m"] = r.fgm - r.fg3m
    r["minutos"] = distribuir_minutos(r.mpg.to_numpy(), contexto)
    r = r[r.minutos >= 1].reset_index(drop=True)
    pesos = {taxa: (r[taxa] / r.minutes * r.minutos).to_numpy() for taxa in TAXAS}
    if pesos["fg3a"].sum() == 0:
        # Time de antes da linha de 3 (1979-80) numa era com ela: quem chuta de 3 são os arremessadores mais
        # longe da cesta, ou seja, os que dão mais assistências do que pegam rebotes (armadores e alas).
        perfil = (r.ast / (r.ast + r.reb)).fillna(0.5).to_numpy()
        pesos["fg3a"] = pesos["fg2a"] * perfil

    # Aproveitamento relativo à média do time, encolhido para 1 quando há poucas tentativas.
    # Normalizado pelo volume de cada um, para o aproveitamento do time continuar o mesmo.
    def relativo(acertos, tentativas, k, peso):
        if tentativas.sum() == 0:
            # Sem nenhuma tentativa (bola de 3 antes de 1979-80): todos com o aproveitamento médio.
            return np.ones(len(tentativas))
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
    time = pd.read_sql(f"SELECT * FROM {TABELA_SOMAS_TIME} WHERE season = ? AND team_id = ?", conexao,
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
