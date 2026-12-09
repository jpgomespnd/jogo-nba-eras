"""Baixa da NBA os totais de carreira de todos os jogadores da história (desde 1946-47), na temporada regular e
nos playoffs, e a lista de todos os jogadores com o primeiro e o último ano.

O banco só tem box scores desde 1970-71: quem jogou antes (Wilt, Russell, o começo do Kareem) ficaria com a
carreira cortada. Estes totais oficiais completam os rankings de carreira do Top 100 (scripts/diario_top100.py).

Uso: python scripts/coletar_lideres.py
Grava em data/lideres/ (fora do Git, como o banco).
"""

import time

import pandas as pd
from nba_api.stats.endpoints import commonallplayers, leagueleaders

from banco import RAIZ_DO_PROJETO

PASTA = RAIZ_DO_PROJETO / "data" / "lideres"
TIPOS = {"regular": "Regular Season", "playoffs": "Playoffs"}
TEMPO_LIMITE = 60
PAUSA = 1.0


def carreira(tipo):
    """Totais de carreira de todos os jogadores num tipo de temporada (uma linha por jogador)."""
    tabela = leagueleaders.LeagueLeaders(season="All Time", per_mode48="Totals", stat_category_abbreviation="PTS",
                                         season_type_all_star=TIPOS[tipo], timeout=TEMPO_LIMITE)
    return tabela.get_data_frames()[0]


def todos_os_jogadores():
    tabela = commonallplayers.CommonAllPlayers(is_only_current_season=0, timeout=TEMPO_LIMITE).get_data_frames()[0]
    return tabela[["PERSON_ID", "DISPLAY_FIRST_LAST", "FROM_YEAR", "TO_YEAR"]]


def principal():
    PASTA.mkdir(parents=True, exist_ok=True)
    for tipo in TIPOS:
        tabela = carreira(tipo)
        if tabela.empty:
            raise RuntimeError(f"A NBA não devolveu os totais de carreira ({tipo}).")
        tabela.to_csv(PASTA / f"carreira_{tipo}.csv", index=False)
        print(f"carreira {tipo}: {len(tabela)} jogadores")
        time.sleep(PAUSA)
    jogadores = todos_os_jogadores()
    jogadores.to_csv(PASTA / "jogadores.csv", index=False)
    print(f"jogadores: {len(jogadores)}")


if __name__ == "__main__":
    pd.options.mode.copy_on_write = True
    principal()
