import random

import pytest

import diario_deep_cut as dc


def test_niveis_vao_do_mais_famoso_ao_menos_conhecido():
    ids = list(range(1, 21))
    pontos = {i: 1000 * i for i in ids}
    saida = dc.com_niveis({"chave": "x", "familia": "dupla", "en": "e", "pt": "p", "ids": ids}, pontos)
    respostas = saida["respostas"]
    assert respostas[0] == [20, 0]
    assert respostas[-1] == [1, 4]
    niveis = [n for _, n in respostas]
    assert niveis == sorted(niveis)
    assert niveis.count(4) == 1
    assert niveis.count(0) == 8 and niveis.count(1) == 6 and niveis.count(2) == 4 and niveis.count(3) == 1
    assert "regular" not in saida


def test_medias_avisam_que_contam_so_a_temporada_regular():
    ids = list(range(1, 13))
    saida = dc.com_niveis({"chave": "m", "familia": "media", "en": "e", "pt": "p", "ids": ids}, {i: i for i in ids})
    assert saida["regular"] is True


def test_melhor_limiar_fica_com_a_lista_mais_perto_do_ideal():
    opcoes = [(10, set(range(300))), (20, set(range(70))), (30, set(range(5)))]
    assert dc.melhor_limiar(opcoes)[0] == 20
    assert dc.melhor_limiar([(1, set(range(3)))]) is None


def test_agenda_nao_repete_familia_demais_nem_pergunta_cedo():
    perguntas = [{"chave": f"{f}{k}", "familia": f} for f in "abcd" for k in range(200)]
    dias = dc.agenda(perguntas, 300, random.Random(1))
    assert all(len(d) == dc.PERGUNTAS_POR_DIA for d in dias)
    for d in dias:
        familias = [p["familia"] for p in d]
        assert max(familias.count(f) for f in familias) <= dc.MAXIMO_POR_FAMILIA
    ultima = {}
    for n, d in enumerate(dias):
        for p in d:
            assert n - ultima.get(p["chave"], -dc.DIAS_SEM_REPETIR) >= dc.DIAS_SEM_REPETIR
            ultima[p["chave"]] = n


def test_agenda_avisa_quando_faltam_perguntas():
    with pytest.raises(ValueError):
        dc.agenda([{"chave": "a", "familia": "a"}], 1, random.Random(1))


def test_numero_em_portugues_usa_virgula():
    assert dc.numero(1.5, "pt") == "1,5"
    assert dc.numero(2.0, "pt") == "2"
    assert dc.numero(1.5) == "1.5"
