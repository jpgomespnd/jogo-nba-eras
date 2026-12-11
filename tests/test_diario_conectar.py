"""O "Can You Connect Them?" (scripts/diario_conectar.py): companheiros de time e caminho mais curto."""

import random

import pandas as pd

import diario_conectar
from diario_conectar import (caminho_mais_curto, distancias, duplas_possiveis, elencos_do_banco,
                             elencos_em_json, grafo, montar_dupla)

LINHAS = [
    ("2000-01", 1, "j1", 10), ("2000-01", 1, "j1", 20),  # 10 e 20 jogaram juntos
    ("2000-01", 1, "j2", 20), ("2000-01", 1, "j2", 30),  # 30 chegou quando 10 já tinha saído
    ("2000-01", 2, "j1", 40), ("2001-02", 2, "j3", 40), ("2001-02", 2, "j3", 30),
]


def test_companheiro_e_quem_jogou_a_mesma_partida_pelo_mesmo_time():
    elencos = elencos_do_banco(LINHAS)
    assert elencos["2000-01", 1]["jogadores"] == {10, 20, 30}
    assert elencos["2000-01", 1]["pares"] == {(10, 20), (20, 30)}
    vizinhos = grafo(elencos)
    assert vizinhos[10] == {20} and vizinhos[40] == {30}


def test_json_guarda_so_quem_nao_jogou_junto():
    elencos = elencos_do_banco(LINHAS)
    nomes = {("2000-01", 1): "BOS", ("2000-01", 2): "LAL", ("2001-02", 2): "LAL"}
    # Posições 0 e 2 (10 e 30) estiveram no elenco, mas nunca na mesma partida.
    assert elencos_em_json(elencos, nomes)[0] == ["BOS", 2000, [10, 20, 30], [2]]


def test_caminho_mais_curto():
    vizinhos = grafo(elencos_do_banco(LINHAS))
    assert caminho_mais_curto(vizinhos, 10, 40) == [10, 20, 30, 40]
    assert caminho_mais_curto(vizinhos, 10, 40, permitidos={20}) is None
    assert caminho_mais_curto(vizinhos, 10, 40, permitidos={20, 30}, rng=random.Random(1)) == [10, 20, 30, 40]


def test_temporada_atual_so_conta_quem_entrou_em_quadra(monkeypatch):
    vazia = pd.DataFrame(columns=["TEAM_ID", "TEAM_NAME", "GAME_ID", "PLAYER_ID", "MIN"])
    jogos = pd.DataFrame([[1, "Cleveland Cavaliers", "j1", 10, 30], [1, "Cleveland Cavaliers", "j1", 20, 0]],
                         columns=vazia.columns)
    monkeypatch.setattr(diario_conectar, "buscar", lambda _, tipo, **extras: jogos if tipo == "regular" else vazia)
    assert diario_conectar.baixar_temporada_atual() == [["2026-27", 1, "Cleveland Cavaliers", "j1", 10]]


def test_duplas_tem_o_mesmo_caminho_curto_entre_conhecidos():
    vizinhos = grafo(elencos_do_banco(LINHAS))
    assert distancias(vizinhos, 10) == {10: 0, 20: 1, 30: 2, 40: 3}
    duplas = duplas_possiveis(vizinhos, {10, 40}, {10, 20, 30, 40})
    assert duplas == {1: [], 2: [(10, 40), (40, 10)], 3: []}
    assert montar_dupla(vizinhos, duplas, {10, 20, 30, 40}, random.Random(1)) in (
        {"de": 10, "para": 40, "exemplo": [20, 30]}, {"de": 40, "para": 10, "exemplo": [30, 20]})
    # Sem o 30 entre os conhecidos, a dupla não serve.
    assert duplas_possiveis(vizinhos, {10, 40}, {10, 20, 40})[2] == []
