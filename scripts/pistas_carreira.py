"""Acrescenta o recorde de pontos num jogo (career high) às pistas do "Whose Career?" (diário e ilimitado).

O recorde sai do banco: o maior número de pontos num jogo da temporada regular, com a temporada em que aconteceu
(a primeira vez, se ele repetiu a marca). O banco só tem box scores desde 1970-71; para quem começou antes, o
recorde ficaria pela metade, então fica None e a tela mostra "Sem registro" (desde 15/12/2026 o diário só sorteia
carreiras a partir de 1970-71; sobraram dois dias já publicados).
Só acrescenta pistas.recorde: o jogador e as outras pistas de cada dia continuam iguais.

Uso: python scripts/pistas_carreira.py (diario_carreira.py e ilimitado.py também chamam completar no fim)
"""

import json

import pandas as pd

from banco import conectar_leitura
from diarios import PASTA_DADOS, gravar

PASTA_DIARIO = PASTA_DADOS / "carreira"
ARQUIVO_ILIMITADO = PASTA_DADOS / "ilimitado" / "carreira.json"
PRIMEIRA_DO_BANCO = "1970-71"

SQL_RECORDES = """
    SELECT pg.player_id, pg.pts, g.season, g.game_date
    FROM player_games pg JOIN games g USING (game_id)
    WHERE g.season_type = 'regular' AND pg.pts IS NOT NULL AND pg.player_id IN ({marcas})
"""


def recordes(conexao, ids):
    """{player_id: {"pts", "temporada"}} com o maior jogo de pontos de cada um na temporada regular."""
    ids = sorted(set(ids))
    if not ids:
        return {}
    jogos = pd.read_sql(SQL_RECORDES.format(marcas=",".join("?" * len(ids))), conexao, params=ids)
    melhores = jogos.sort_values(["pts", "game_date"], ascending=[False, True]).drop_duplicates("player_id")
    return {int(m.player_id): {"pts": int(m.pts), "temporada": m.season} for m in melhores.itertuples()}


def completar(desafios, conexao):
    """Põe pistas.recorde em cada desafio (no lugar). Devolve quantos ficaram sem recorde."""
    def completo(d):
        return bool(d["linhas"]) and d["linhas"][0]["temporada"] >= PRIMEIRA_DO_BANCO

    achados = recordes(conexao, [d["jogador"] for d in desafios if completo(d)])
    sem = 0
    for d in desafios:
        d["pistas"]["recorde"] = achados.get(d["jogador"]) if completo(d) else None
        d["pistas"].pop("altura", None)
        sem += d["pistas"]["recorde"] is None
    return sem


def principal():
    arquivos = sorted(PASTA_DIARIO.glob("*.json"))
    diarios = [json.loads(a.read_text(encoding="utf-8")) for a in arquivos]
    ilimitado = json.loads(ARQUIVO_ILIMITADO.read_text(encoding="utf-8"))
    with conectar_leitura() as conexao:
        sem_diario = completar(diarios, conexao)
        sem_ilimitado = completar(ilimitado, conexao)
    for arquivo, desafio in zip(arquivos, diarios):
        gravar(arquivo, desafio)
    gravar(ARQUIVO_ILIMITADO, ilimitado)
    print(f"diário: {len(diarios)} carreiras, {sem_diario} sem recorde; "
          f"ilimitado: {len(ilimitado)}, {sem_ilimitado} sem recorde")


if __name__ == "__main__":
    principal()
