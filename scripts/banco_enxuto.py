"""Gera o banco enxuto que vai para produção: só o que a API lê, num arquivo pequeno o bastante para o Git.

Uso (da raiz do projeto, depois de rodar a coleta e os scripts de estatística):
    .venv\\Scripts\\python scripts\\banco_enxuto.py

O que entra:
- fatores_time, liga, forca_time e pesos_forca, inteiros (os números do modelo);
- games e team_games só dos playoffs: a view vw_confrontos acha os campeões;
- somas_time: assistências, roubos, tocos e faltas de cada time na temporada regular (elenco.CONSULTA_SOMAS_TIME);
- somas_jogador no lugar de player_games: cada jogador por time e temporada, já somado por
  elenco.somar_jogadores. É o que montam os elencos e os cestinhas, em vez de 870 mil linhas de jogo.
"""

import sqlite3
import sys

import pandas as pd

from banco import CAMINHO_BANCO, RAIZ_DO_PROJETO, conectar_leitura
from elenco import CONSULTA_JOGADORES, CONSULTA_SOMAS_TIME, TABELA_SOMAS, TABELA_SOMAS_TIME, somar_jogadores

CAMINHO_ENXUTO = RAIZ_DO_PROJETO / "deploy" / "nba_eras_api.db"
TABELAS_DO_MODELO = ["fatores_time", "liga", "forca_time", "pesos_forca"]

ESQUEMA = f"""
CREATE TABLE games (
    game_id     TEXT PRIMARY KEY,
    season      TEXT NOT NULL,
    season_type TEXT NOT NULL,
    game_date   TEXT NOT NULL,
    is_neutral  INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX idx_games_season ON games (season, season_type);

CREATE TABLE team_games AS SELECT * FROM origem.team_games WHERE 0;
CREATE INDEX idx_team_games_jogo ON team_games (game_id, team_id);
CREATE INDEX idx_{TABELA_SOMAS}_temporada ON {TABELA_SOMAS} (season);
"""
JOGOS_DE_PLAYOFF = "SELECT game_id FROM origem.games WHERE season_type = 'playoffs'"


def somas_de_todas_as_temporadas(origem):
    """(somas dos jogadores, somas dos times) de todas as temporadas, calculadas no banco completo."""
    conexao = conectar_leitura(origem)
    try:
        temporadas = [s for (s,) in conexao.execute("SELECT DISTINCT season FROM games ORDER BY season")]
        jogadores = pd.concat([somar_jogadores(pd.read_sql(CONSULTA_JOGADORES, conexao, params=(s,))).assign(season=s)
                               for s in temporadas])
        return jogadores, pd.read_sql(CONSULTA_SOMAS_TIME, conexao)
    finally:
        conexao.close()


def gerar(origem=CAMINHO_BANCO, destino=CAMINHO_ENXUTO):
    if not origem.exists():
        sys.exit(f"Banco completo não encontrado em {origem}: rode a coleta e os scripts de estatística antes.")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.unlink(missing_ok=True)
    somas, somas_time = somas_de_todas_as_temporadas(origem)

    conexao = sqlite3.connect(destino.resolve().as_uri(), uri=True)
    try:
        # O banco completo entra só para leitura: daqui ninguém escreve nele.
        conexao.execute("ATTACH DATABASE ? AS origem", (f"{origem.resolve().as_uri()}?mode=ro",))
        somas.astype({"trocado": int}).to_sql(TABELA_SOMAS, conexao, index=False)
        somas_time.to_sql(TABELA_SOMAS_TIME, conexao, index=False)
        conexao.executescript(ESQUEMA)
        for tabela in TABELAS_DO_MODELO:
            conexao.execute(f"CREATE TABLE {tabela} AS SELECT * FROM origem.{tabela}")
        conexao.execute("INSERT INTO games SELECT game_id, season, season_type, game_date, is_neutral FROM origem.games "
                        "WHERE season_type = 'playoffs'")
        conexao.execute(f"INSERT INTO team_games SELECT * FROM origem.team_games WHERE game_id IN ({JOGOS_DE_PLAYOFF})")
        # A mesma view do banco completo, lida pela API em series_reais.montar_series.
        view = conexao.execute("SELECT sql FROM origem.sqlite_master WHERE name = 'vw_confrontos'").fetchone()[0]
        conexao.execute(view)
        conexao.commit()
        conexao.execute("DETACH DATABASE origem")
        conexao.execute("VACUUM")
    finally:
        conexao.close()
    return destino


def main():
    destino = gerar()
    print(f"Banco enxuto em {destino.relative_to(RAIZ_DO_PROJETO)}: {destino.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
