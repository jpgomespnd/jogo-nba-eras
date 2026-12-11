"""O "What Connects Them?" (scripts/diario_conexoes.py e ligacoes.py): divisão única e ligações."""

import random

from diario_conexoes import divisoes, montar_desafio
from ligacoes import Ligacao, montar, polegadas, sobrenome


def test_divisao_unica_e_ambigua():
    certa = [[g] for g in range(4) for _ in range(4)]
    assert divisoes(certa) == 1
    # Um jogador que cabe em dois grupos não atrapalha, se a troca não fecha.
    assert divisoes([[0, 1], *certa[1:]]) == 1
    # Um de cada lado que podem trocar de lugar: duas divisões.
    assert divisoes([[0, 1], *certa[1:4], [0, 1], *certa[5:]]) == 2


def ligacoes_de_teste():
    familias = ["nome", "time", "premio", "origem", "curiosidade"]
    return [Ligacao(f, f, f, f, f, frozenset([*range(20 * k, 20 * k + 12), 20 * ((k + 1) % 5)]), frozenset([20 * k + 5]))
            for k, f in enumerate(familias)]


def test_desafio_tem_4_grupos_de_4_sem_repetir_nem_usar_quem_deixa_duvida():
    ligacoes = ligacoes_de_teste()
    fama = dict.fromkeys(range(100), 1)
    for semente in range(20):
        desafio = montar_desafio(ligacoes, fama, random.Random(semente))
        ids = [i for _, quatro in desafio for i in quatro]
        assert len(desafio) == 4 and len(set(ids)) == 16
        assert all(i in l.quem for l, quatro in desafio for i in quatro)
        assert not any(i in l.duvida for l, _ in desafio for i in ids)
        assert divisoes([[g for g, (l, _) in enumerate(desafio) if i in l.quem] for i in ids]) == 1


def jogador(nome, sobrenome_, **perfil):
    return {"perfil": {"FIRST_NAME": nome, "LAST_NAME": sobrenome_, "DISPLAY_FIRST_LAST": f"{nome} {sobrenome_}",
                       "HEIGHT": "6-6", **perfil},
            "temporadas": [{"SEASON_ID": "2010-11", "TEAM_ID": 1610612748, "TEAM_ABBREVIATION": "MIA", "PTS": 10,
                            "REB": 1, "AST": 1, "FG3M": None, "BLK": 0, "STL": 0}],
            "premios": []}


def test_ligacoes_por_nome_time_e_draft():
    jogadores = {1: jogador("Coby", "White", DRAFT_YEAR="2003"), 2: jogador("Jeff", "Green", DRAFT_YEAR="2003"),
                 3: jogador("Dee", "Brown", DRAFT_YEAR="2003"), 4: jogador("Danny", "Green", DRAFT_YEAR="2003"),
                 5: jogador("Jalen", "Rose", DRAFT_YEAR="2004")}
    por_chave = {l.chave: l for l in montar(jogadores)}
    assert por_chave["cor"].quem == {1, 2, 3, 4} and por_chave["cor"].duvida == {5}
    assert por_chave["time:Heat"].quem == {1, 2, 3, 4, 5}
    assert por_chave["draft:2003"].quem == {1, 2, 3, 4}
    assert "draft:2004" not in por_chave


def test_sobrenome_sem_junior_e_altura():
    assert sobrenome({"LAST_NAME": "Carter Jr."}) == "Carter"
    assert polegadas("7-1") == 85 and polegadas("") is None
