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
