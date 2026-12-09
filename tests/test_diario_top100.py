import random

import pandas as pd
import pytest

import diario_top100 as top100
from diarios import juntar_jogadores


def totais(n, season="2000-01", team_id=1):
    return pd.DataFrame({
        "player_id": range(1, n + 1), "player_name": [f"Jogador {i:03d}" for i in range(1, n + 1)],
        "team_id": team_id, "season": season, "pts": range(n, 0, -1), "reb": [5] * n, "ast": range(1, n + 1),
        "fg3m": [0] * n, "jogos": [10] * n,
    })


def test_top_ordena_e_desempata_pelo_nome():
    tabela = totais(120)
    tabela.loc[tabela.player_id == 2, "pts"] = 120  # empata com o Jogador 001
    lista = top100.top(tabela, "pts")
    assert len(lista) == 100
    assert lista[0] == [1, "Jogador 001", 120]
    assert lista[1] == [2, "Jogador 002", 120]
    assert lista[-1][2] == 21


def test_top_sem_100_com_valor_nao_vira_lista():
    assert top100.top(totais(99), "pts") is None
    assert top100.top(totais(150), "fg3m") is None  # ninguém acertou uma bola de 3


def test_bola_de_3_da_temporada_so_com_a_linha_curta():
    antes = totais(150, season="1985-86").assign(fg3m=1)
    depois = totais(150, season="1995-96").assign(fg3m=1)
    listas = top100.listas_de_temporada(pd.concat([antes, depois]))
    de_3 = [l["temporada"] for l in listas if l["estatistica"] == "fg3m"]
    assert de_3 == ["1995-96"]


def test_franquia_soma_as_temporadas_do_jogador():
    tabela = pd.concat([totais(110, "2000-01"), totais(110, "2001-02")])
    franquias = pd.DataFrame({"team_id": [1], "team_name": ["Time"], "team_abbreviation": ["TIM"]})
    pts = next(l for l in top100.listas_de_franquia(tabela, franquias) if l["estatistica"] == "pts")
    assert pts["lista"][0] == [1, "Jogador 001", 220]
    assert pts["time"] == {"nome": "Time", "sigla": "TIM"}


def lista(tipo, n):
    return {"tipo": tipo, "estatistica": "pts", "temporada": str(n), "lista": []}


def test_escolher_nao_repete_e_alterna_os_tipos():
    listas = [lista(t, n) for t in ("carreira", "franquia", "temporada") for n in range(5)]
    escolhidas = top100.escolher(listas, 9, random.Random(1), usadas=[top100.chave(listas[0])])
    chaves = [top100.chave(l) for l in escolhidas]
    assert len(set(chaves)) == 9
    assert top100.chave(listas[0]) not in chaves
    for volta in range(3):
        assert {l["tipo"] for l in escolhidas[3 * volta : 3 * volta + 3]} == {"carreira", "franquia", "temporada"}


def test_escolher_avisa_quando_faltam_listas():
    with pytest.raises(ValueError, match="Faltaram listas"):
        top100.escolher([lista("carreira", 1)], 2, random.Random(1))


def test_juntar_jogadores_usa_a_carreira_inteira():
    banco = [[1, "Wilt", "1970-71", "1972-73"], [2, "Novo", "2020-21", "2024-25"]]
    historia = [[1, "Wilt", "1959-60", "1972-73"], [3, "Russell", "1956-57", "1968-69"]]
    assert juntar_jogadores(banco, historia) == [
        [2, "Novo", "2020-21", "2024-25"], [3, "Russell", "1956-57", "1968-69"], [1, "Wilt", "1959-60", "1972-73"]]


def test_jogadores_da_historia_no_formato_da_busca():
    tabela = pd.DataFrame({"PERSON_ID": [76375], "DISPLAY_FIRST_LAST": ["Wilt Chamberlain"], "FROM_YEAR": [1959],
                           "TO_YEAR": [1972]})
    assert top100.jogadores_da_historia(tabela) == [[76375, "Wilt Chamberlain", "1959-60", "1972-73"]]
