"""Baixa o box score de cada jogador em cada jogo (temporada regular e playoffs) para o banco.

Rode coletar_jogos.py antes: só entram jogos que já estão na tabela games.
Temporadas que já estão no banco são puladas; use --refazer para baixar de novo.

Nos anos 70 e 80 o box score de time da NBA vem com buracos (arremessos, rebotes, roubos, erros): depois de gravar
os jogadores, cada buraco de team_games é preenchido com a soma dos jogadores, mas só quando o box score dos
jogadores daquele time no jogo está completo (todos têm o número e os pontos somam o placar). Se não, fica NULL.
"""

import sys
import time

from banco import conectar, criar_tabelas
from coletar_jogos import ESTATISTICAS_TIME, PAUSA_SEGUNDOS, TIPOS, buscar, como_registrado
from temporadas import TEMPORADAS

TEMPO_LIMITE_SEGUNDOS = 60
ESTATISTICAS = ["fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "reb", "ast", "stl", "blk", "tov", "pf"]
COLUNAS = ["game_id", "player_id", "player_name", "team_id", "minutes", "pts", *ESTATISTICAS, "plus_minus"]

SQL_JOGADOR_NO_JOGO = f"""
    INSERT OR REPLACE INTO player_games ({", ".join(COLUNAS)})
    VALUES ({", ".join(":" + c for c in COLUNAS)})
"""


# Minutos de quem jogou somam ~240 por time; abaixo disso, o box score do jogo não tem os minutos de todos.
MINUTOS_COMPLETOS = 0.95


def preparar(jogadores, jogos_conhecidos, temporada):
    jogadores = jogadores.rename(columns={"MIN": "minutes"}).rename(columns=str.lower)
    jogadores = jogadores[jogadores.game_id.isin(jogos_conhecidos)].copy()
    # Minuto 0 em quem pontuou, ou num jogo cujos minutos não fecham, é minuto não registrado (nos anos 70).
    soma_minutos = jogadores.groupby(["game_id", "team_id"]).minutes.transform("sum")
    sem_minutos = (jogadores.minutes == 0) & ((jogadores.pts > 0) | (soma_minutos < MINUTOS_COMPLETOS * 240))
    jogadores["minutes"] = jogadores.minutes.where(~sem_minutos)
    jogadores = como_registrado(jogadores, [*ESTATISTICAS, "minutes", "plus_minus"], temporada)
    return jogadores[COLUNAS].to_dict("records")


def completar_times(conexao, temporada, tipo):
    """Preenche os NULL de team_games com a soma dos jogadores, onde o box score dos jogadores está completo."""
    somas = ", ".join(f"SUM(p.{c}) AS {c}, COUNT(p.{c}) AS n_{c}" for c in ESTATISTICAS_TIME)
    for c in ESTATISTICAS_TIME:
        conexao.execute(f"""
            UPDATE team_games SET {c} = s.{c}
            FROM (SELECT p.game_id, p.team_id, COUNT(*) AS linhas, SUM(p.pts) AS pts, {somas}
                  FROM player_games p JOIN games g USING (game_id)
                  WHERE g.season = ? AND g.season_type = ? GROUP BY p.game_id, p.team_id) AS s
            WHERE team_games.{c} IS NULL AND team_games.game_id = s.game_id AND team_games.team_id = s.team_id
              AND s.n_{c} = s.linhas AND s.pts = team_games.pts""", (temporada, tipo))
    # Rebote total = ofensivo + defensivo, quando só ele faltava.
    conexao.execute("""
        UPDATE team_games SET reb = oreb + dreb
        WHERE reb IS NULL AND oreb IS NOT NULL AND dreb IS NOT NULL
          AND game_id IN (SELECT game_id FROM games WHERE season = ? AND season_type = ?)""", (temporada, tipo))


def ja_baixada(conexao, temporada, tipo):
    consulta = ("SELECT 1 FROM player_games p JOIN games g USING (game_id) "
                "WHERE g.season = ? AND g.season_type = ? LIMIT 1")
    return conexao.execute(consulta, (temporada, tipo)).fetchone() is not None


def main():
    refazer = "--refazer" in sys.argv
    conexao = conectar()
    try:
        criar_tabelas(conexao)
        for temporada in TEMPORADAS:
            for tipo in TIPOS:
                if not refazer and ja_baixada(conexao, temporada, tipo):
                    continue
                jogos_conhecidos = {linha[0] for linha in conexao.execute(
                    "SELECT game_id FROM games WHERE season = ? AND season_type = ?", (temporada, tipo))}
                print(f"Baixando jogadores {temporada} ({tipo})...")
                linhas = preparar(buscar(temporada, tipo, TEMPO_LIMITE_SEGUNDOS, player_or_team_abbreviation="P"),
                                  jogos_conhecidos, temporada)
                with conexao:
                    conexao.executemany(SQL_JOGADOR_NO_JOGO, linhas)
                    completar_times(conexao, temporada, tipo)
                print(f"  {len(linhas)} linhas salvas.")
                time.sleep(PAUSA_SEGUNDOS)
    finally:
        conexao.close()


if __name__ == "__main__":
    main()
