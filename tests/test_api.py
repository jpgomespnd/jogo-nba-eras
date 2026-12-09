LAKERS, WARRIORS = 1610612747, 1610612744
CONFRONTO = {"temporada_a": "2009-10", "time_a": LAKERS, "temporada_b": "2016-17", "time_b": WARRIORS,
             "era": "anos 90", "mando": "a"}


def test_saude(cliente):
    r = cliente.get("/saude")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "temporadas": 56}


def test_temporadas_vao_de_1970_a_2025(cliente):
    temporadas = cliente.get("/temporadas").json()
    assert temporadas[0] == "2025-26"
    assert temporadas[-1] == "1970-71"


def test_times_traz_campanha_selos_e_destaques(cliente):
    times = {t["sigla"]: t for t in cliente.get("/times", params={"temporada": "2016-17"}).json()}
    gsw = times["GSW"]
    assert (gsw["vitorias"], gsw["derrotas"]) == (67, 15)
    assert 1 <= len(gsw["selos"]) <= 3
    assert {d["jogador"] for d in gsw["destaques"]} & {"Stephen Curry", "Kevin Durant"}


def test_times_marca_so_o_campeao_da_temporada(cliente):
    for temporada, campeao in (("1970-71", "MIL"), ("1976-77", "POR"), ("1979-80", "LAL"), ("1985-86", "BOS"),
                               ("1997-98", "CHI"), ("2015-16", "CLE"), ("2016-17", "GSW")):
        times = cliente.get("/times", params={"temporada": temporada}).json()
        assert [t["sigla"] for t in times if t["campeao"]] == [campeao]


def test_temporada_inexistente_da_404(cliente):
    assert cliente.get("/times", params={"temporada": "1969-70"}).status_code == 404


def test_eras(cliente):
    eras = cliente.get("/eras").json()
    assert [e["nome"] for e in eras] == ["anos 70", "anos 80", "anos 90", "anos 2000", "anos 2010", "anos 2020"]
    assert eras[1]["volume_de_3"] < eras[-1]["volume_de_3"]
    # Anos 70: sem linha de 3, nem volume nem valor do arremesso de 3.
    assert eras[0]["volume_de_3"] == 0 and eras[0]["pontos_por_arremesso_de_3"] is None
    assert (eras[0]["inicio"], eras[0]["fim"], eras[1]["inicio"]) == ("1970-71", "1978-79", "1979-80")


def test_textos_em_portugues(cliente):
    eras = cliente.get("/eras", params={"idioma": "pt"}).json()
    assert eras[0]["rotulo"] == "Anos 70" and "arremesso" in eras[0]["descricao"]
    selos = {s for t in cliente.get("/times", params={"temporada": "2016-17", "idioma": "pt"}).json() for s in t["selos"]}
    assert "Ataque de elite" in selos and "Elite offense" not in selos
    en = cliente.post("/serie", json=CONFRONTO).json()
    pt = cliente.post("/serie", json={**CONFRONTO, "idioma": "pt"}).json()
    assert [(j["pts_a"], j["pts_b"]) for j in pt["jogos"]] == [(j["pts_a"], j["pts_b"]) for j in en["jogos"]]
    assert "vence o jogo 1" in pt["jogos"][0]["manchete"]


def test_idioma_desconhecido_da_422(cliente):
    assert cliente.get("/eras", params={"idioma": "es"}).status_code == 422
    assert cliente.post("/serie", json={**CONFRONTO, "idioma": "es"}).status_code == 422


def test_serie_termina_quando_alguem_faz_4(cliente):
    serie = cliente.post("/serie", json=CONFRONTO).json()
    jogos = serie["jogos"]
    assert 4 <= len(jogos) <= 7
    ultimo = jogos[-1]
    assert max(ultimo["vitorias_a"], ultimo["vitorias_b"]) == 4
    assert serie["vencedor"] == ("a" if ultimo["vitorias_a"] == 4 else "b")
    box_do_campeao = ultimo["box_a"] if serie["vencedor"] == "a" else ultimo["box_b"]
    assert serie["mvp"]["jogador"] in {j["Jogador"] for j in box_do_campeao}


def test_box_score_soma_o_placar(cliente):
    jogo = cliente.post("/serie", json=CONFRONTO).json()["jogos"][0]
    assert sum(j["PTS"] for j in jogo["box_a"]) == jogo["pts_a"]
    assert sum(j["PTS"] for j in jogo["box_b"]) == jogo["pts_b"]
    assert sum(lance["pontos"] for lance in jogo["lances"]) == jogo["pts_a"] + jogo["pts_b"]


def test_times_dos_anos_70_jogam_em_qualquer_era(cliente):
    # Bucks 1970-71 (erros, rebotes ofensivos, roubos e tocos estimados) x Celtics 1985-86, nos anos 70 e nos 2020.
    times_71 = {t["sigla"]: t for t in cliente.get("/times", params={"temporada": "1970-71"}).json()}
    bucks = times_71["MIL"]
    assert (bucks["vitorias"], bucks["derrotas"]) == (66, 16) and bucks["campeao"]
    assert "Kareem Abdul-Jabbar" in {d["jogador"] for d in bucks["destaques"]}
    confronto = {**CONFRONTO, "temporada_a": "1970-71", "time_a": bucks["id"], "temporada_b": "1985-86",
                 "time_b": 1610612738}
    for era in ("anos 70", "anos 2020"):
        serie = cliente.post("/serie", json={**confronto, "era": era}).json()
        jogo = serie["jogos"][0]
        assert sum(j["PTS"] for j in jogo["box_a"]) == jogo["pts_a"]
        bolas_de_3 = sum(int(j["3P"].split("-")[1]) for j in jogo["box_a"] + jogo["box_b"])
        assert (bolas_de_3 == 0) == (era == "anos 70")
        r = cliente.post("/revelar", json={**confronto, "era": era}).json()
        assert 0 < r["chance_a"] < 1


def test_mesma_semente_mesma_serie(cliente):
    pedido = {**CONFRONTO, "semente": 7}
    placares = lambda s: [(j["pts_a"], j["pts_b"]) for j in s["jogos"]]
    assert placares(cliente.post("/serie", json=pedido).json()) == placares(cliente.post("/serie", json=pedido).json())


def test_time_inexistente_da_404(cliente):
    assert cliente.post("/serie", json={**CONFRONTO, "time_a": 123}).status_code == 404


def test_era_inexistente_da_422(cliente):
    assert cliente.post("/serie", json={**CONFRONTO, "era": "anos 60"}).status_code == 422


def test_mando_invalido_da_422(cliente):
    assert cliente.post("/serie", json={**CONFRONTO, "mando": "casa"}).status_code == 422


def test_revelar_chances_e_placares(cliente):
    r = cliente.post("/revelar", json=CONFRONTO).json()
    assert abs(r["chance_a"] + r["chance_b"] - 1) < 1e-9
    total = sum(r["placares"]["a"].values()) + sum(r["placares"]["b"].values())
    assert abs(total - 1) < 1e-9
    assert abs(sum(r["placares"]["a"].values()) - r["chance_a"]) < 1e-9
    assert set(r["estilos"]["a"]) == set(r["estilos"]["b"])


def test_revelar_bate_com_a_validacao_conhecida(cliente):
    # Lakers 2009-10 x Warriors 2016-17 nos anos 90, mando do Lakers: 18,3% (semente fixa). Era 18,9% quando o banco
    # começava em 1990-91: agora as séries vencidas em 1988-89 e 1989-90 contam na força de 1990-91 e 1991-92,
    # e isso muda um pouco os pesos da força.
    assert round(cliente.post("/revelar", json=CONFRONTO).json()["chance_a"], 3) == 0.183


def test_trocar_o_mando_favorece_quem_joga_em_casa(cliente):
    com_mando = cliente.post("/revelar", json=CONFRONTO).json()["chance_a"]
    sem_mando = cliente.post("/revelar", json={**CONFRONTO, "mando": "b"}).json()["chance_a"]
    assert com_mando > sem_mando


# Proteções para produção: limites nos campos, limite de pedidos por IP, cabeçalhos e CORS.

def test_campos_fora_do_formato_dao_422(cliente):
    for errado in ({"temporada_a": "2009"}, {"semente": -1}, {"semente": 2**40}, {"era": "x" * 50},
                   {"time_a": 10**20}, {"campo_extra": 1}):
        assert cliente.post("/serie", json={**CONFRONTO, **errado}).status_code == 422, errado


def test_limite_por_ip_devolve_429(cliente, monkeypatch):
    import api

    monkeypatch.setattr(api, "LIMITE_SIMULACOES", 0)
    r = cliente.post("/revelar", json=CONFRONTO)
    assert r.status_code == 429
    assert 1 <= int(r.headers["Retry-After"]) <= 60
    assert cliente.get("/saude").status_code == 200  # as rotas leves têm o próprio limite


def test_limite_conta_por_ip_e_por_minuto():
    from api import LimitePorIp

    limite = LimitePorIp()
    assert [limite.permitir("1.1.1.1", "simulacoes", 2) for _ in range(3)] == [True, True, False]
    assert limite.permitir("2.2.2.2", "simulacoes", 2)
    assert limite.permitir("1.1.1.1", "geral", 2)


def test_ip_atras_do_proxy_ignora_o_que_o_cliente_inventou(monkeypatch):
    import api

    pedido = type("Pedido", (), {"headers": {"x-forwarded-for": "6.6.6.6, 203.0.113.9"}, "client": None})()
    monkeypatch.setattr(api, "PROXIES_NA_FRENTE", 1)
    assert api.ip_do_cliente(pedido) == "203.0.113.9"


def test_cabecalhos_de_seguranca_e_cache(cliente):
    r = cliente.get("/temporadas")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert "max-age" in r.headers["Cache-Control"]


def test_cors_so_libera_o_front_configurado(cliente):
    def preflight(origem):
        return cliente.options("/serie", headers={"Origin": origem, "Access-Control-Request-Method": "POST",
                                                  "Access-Control-Request-Headers": "content-type"})

    assert preflight("http://localhost:5173").headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in preflight("https://site-qualquer.example").headers


def test_serie_repetida_vem_do_cache(cliente):
    import api

    pedido = {**CONFRONTO, "semente": 11}
    primeira = cliente.post("/serie", json=pedido).content
    acertos = api.serie_pronta.cache_info().hits
    assert cliente.post("/serie", json=pedido).content == primeira
    assert api.serie_pronta.cache_info().hits == acertos + 1
