"""Lista os jogadores que têm foto oficial na NBA (cdn.nba.com), para o front saber quando usá-la.

Para quem não tem foto, a NBA devolve uma silhueta cinza com status 200, então o navegador não percebe a falta
(e a NBA não libera o acesso de outro site à imagem para conferir). Aqui cada foto é consultada só pelo cabeçalho:
se a assinatura (ETag) for a da silhueta, o jogador fica de fora e o site usa a foto livre ou a camisa.

Candidatos: todos os jogadores da busca dos jogos diários (jogadores.json) e os que já têm foto livre (fotos.json).
Saída: front/src/diarios/dados/fotos_nba.json, a lista dos ids com foto oficial.
Uso: python scripts/coletar_fotos_nba.py
"""

import json
from concurrent.futures import ThreadPoolExecutor

import requests

from banco import RAIZ_DO_PROJETO

PASTA = RAIZ_DO_PROJETO / "front" / "src" / "diarios" / "dados"
ARQUIVO = PASTA / "fotos_nba.json"
ENDERECO = "https://cdn.nba.com/headshots/nba/latest/260x190/{}.png"
# Assinatura da silhueta que a NBA devolve para quem não tem foto (a mesma de um id que não existe).
SILHUETA = '"7475ba9619305909d7998dd9dba02481"'
CABECALHO = {"User-Agent": "Mozilla/5.0 (educational project)"}
EM_PARALELO = 8


def candidatos():
    ids = {jogador[0] for jogador in json.loads((PASTA / "jogadores.json").read_text(encoding="utf-8"))}
    ids |= {int(i) for i in json.loads((PASTA / "fotos.json").read_text(encoding="utf-8"))}
    return sorted(ids)


def tem_foto(sessao, id_jogador):
    for _ in range(3):
        try:
            r = sessao.head(ENDERECO.format(id_jogador), headers=CABECALHO, timeout=15)
            if r.status_code == 200:
                return r.headers.get("ETag") != SILHUETA
            if r.status_code in (403, 404):
                return False
        except requests.RequestException:
            pass
    raise RuntimeError(f"sem resposta da NBA para o jogador {id_jogador}")


def main():
    ids = candidatos()
    with requests.Session() as sessao, ThreadPoolExecutor(EM_PARALELO) as grupo:
        respostas = list(grupo.map(lambda i: tem_foto(sessao, i), ids))
    com_foto = [i for i, sim in zip(ids, respostas) if sim]
    ARQUIVO.write_text(json.dumps(com_foto, separators=(",", ":")), encoding="utf-8")
    print(f"{len(com_foto)} de {len(ids)} jogadores têm foto oficial -> {ARQUIVO}")


if __name__ == "__main__":
    main()
