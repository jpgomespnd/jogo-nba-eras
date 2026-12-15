from pistas_quem_fez import perfil


def test_posicao_e_origem():
    dados = {"perfil": {"POSITION": "Guard", "SCHOOL": "North Carolina", "COUNTRY": "USA"}, "temporadas": []}
    assert perfil(dados) == {"posicao": "Guard", "escola": "North Carolina", "pais": "USA"}


def test_campo_vazio_vira_none():
    assert perfil({"perfil": {"POSITION": "", "SCHOOL": None}}) == {"posicao": None, "escola": None, "pais": None}
