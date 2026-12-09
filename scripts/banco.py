import os
import sqlite3
from pathlib import Path

RAIZ_DO_PROJETO = Path(__file__).resolve().parent.parent
CAMINHO_ESQUEMA = RAIZ_DO_PROJETO / "sql" / "schema.sql"
# Banco completo da coleta (fora do Git). Em produção, BANCO_NBA aponta para o enxuto de deploy/
# (gerado por scripts/banco_enxuto.py); o caminho relativo é contado a partir da raiz do projeto.
CAMINHO_BANCO = RAIZ_DO_PROJETO / os.environ.get("BANCO_NBA", "data/nba_eras.db")


def conectar(caminho=CAMINHO_BANCO):
    caminho = Path(caminho)
    caminho.parent.mkdir(parents=True, exist_ok=True)
    conexao = sqlite3.connect(caminho)
    conexao.execute("PRAGMA foreign_keys = ON")
    return conexao


def conectar_leitura(caminho=CAMINHO_BANCO):
    """Conexão só de leitura, para a API e as simulações: falha se o banco não existir em vez de criar um vazio."""
    caminho = Path(caminho).resolve()
    return sqlite3.connect(f"{caminho.as_uri()}?mode=ro", uri=True)


def criar_tabelas(conexao):
    conexao.executescript(CAMINHO_ESQUEMA.read_text(encoding="utf-8"))
    aceitar_nulos(conexao)


def aceitar_nulos(conexao):
    """Bancos criados antes de 1970-71 entrar tinham NOT NULL em todas as estatísticas: recria as duas tabelas
    de box score com o esquema atual (que aceita NULL no que a NBA não registrou), copiando as linhas."""
    esquema = CAMINHO_ESQUEMA.read_text(encoding="utf-8")
    for tabela in ("team_games", "player_games"):
        colunas = conexao.execute(f"PRAGMA table_info({tabela})").fetchall()
        if not any(nome == "stl" and not_null for _, nome, _, not_null, *_ in colunas):
            continue
        inicio = esquema.index(f"CREATE TABLE IF NOT EXISTS {tabela}")
        criar = esquema[inicio:esquema.index(";", inicio)].replace(f"IF NOT EXISTS {tabela}", f"{tabela}_nova")
        nomes = ", ".join(nome for _, nome, *_ in colunas)
        with conexao:
            # A view lê team_games: sai antes da troca e volta no fim, com o esquema.
            conexao.execute("DROP VIEW IF EXISTS vw_confrontos")
            conexao.execute(f"DROP TABLE IF EXISTS {tabela}_nova")
            conexao.execute(criar)
            conexao.execute(f"INSERT INTO {tabela}_nova ({nomes}) SELECT {nomes} FROM {tabela}")
            conexao.execute(f"DROP TABLE {tabela}")
            conexao.execute(f"ALTER TABLE {tabela}_nova RENAME TO {tabela}")
        print(f"{tabela}: colunas de estatística agora aceitam NULL.")
    conexao.executescript(esquema)
