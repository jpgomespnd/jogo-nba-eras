"""Busca fotos livres dos jogadores no Wikimedia Commons (as da Wikipédia), com autor e licença para o crédito.

Liga cada jogador ao Wikidata pelo id da NBA (propriedade P3647) e pega a imagem principal dele (P18). Só entram
fotos com licença livre (CC BY, CC BY-SA, CC0 ou domínio público); quem não tiver foto fica com o avatar de camisa.
Candidatos: quem fez pelo menos PONTOS_MINIMOS pontos na carreira (data/lideres/carreira_regular.csv) e as
respostas do "Quem fez essa linha?" (quem-fez.json).

Saída: front/src/diarios/dados/fotos.json, {id: {url, pagina, autor, licenca}}.
Uso: python scripts/coletar_fotos.py
"""

import json
import re
import time
from html import unescape
from urllib.parse import unquote

import pandas as pd
import requests

from banco import RAIZ_DO_PROJETO

ARQUIVO = RAIZ_DO_PROJETO / "front" / "src" / "diarios" / "dados" / "fotos.json"
LIDERES = RAIZ_DO_PROJETO / "data" / "lideres" / "carreira_regular.csv"
QUEM_FEZ = RAIZ_DO_PROJETO / "front" / "src" / "diarios" / "dados" / "quem-fez.json"
PONTOS_MINIMOS = 5000
LARGURA = 320
LOTE = 50
PAUSA = 3
CABECALHO = {"User-Agent": "nba-study-script/0.1 (educational project)"}
LICENCAS_LIVRES = re.compile(r"^(CC BY(-SA)? [\d.]+.*|CC0|Public domain|PD.*)$", re.IGNORECASE)


def sem_html(texto):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", texto or ""))).strip()


def imagens_do_wikidata():
    consulta = "SELECT ?nba ?img WHERE { ?p wdt:P3647 ?nba . ?p wdt:P18 ?img }"
    resposta = requests.get("https://query.wikidata.org/sparql", params={"query": consulta, "format": "json"},
                            headers=CABECALHO, timeout=120)
    resposta.raise_for_status()
    imagens = {}
    for linha in resposta.json()["results"]["bindings"]:
        nba = linha["nba"]["value"]
        if nba.isdigit():
            imagens.setdefault(int(nba), unquote(linha["img"]["value"].rsplit("/", 1)[-1]))
    return imagens


def licenca_livre(nome):
    return bool(nome) and bool(LICENCAS_LIVRES.match(nome.strip()))


def detalhes(arquivos):
    """{arquivo: {url, pagina, autor, licenca}} para um lote de arquivos do Commons; os não livres ficam de fora."""
    parametros = {
        "action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata",
        "iiurlwidth": LARGURA, "titles": "|".join(f"File:{a}" for a in arquivos), "maxlag": 5,
    }
    for tentativa in range(1, 6):
        resposta = requests.get("https://commons.wikimedia.org/w/api.php", headers=CABECALHO, timeout=60,
                                params=parametros)
        if resposta.status_code != 429:
            break
        # Pedidos demais: o Commons pede para esperar; respeita o Retry-After (ou espera cada vez mais).
        time.sleep(int(resposta.headers.get("Retry-After", 0) or 0) or 10 * tentativa)
    resposta.raise_for_status()
    dados = resposta.json()["query"]
    normalizados = {n["to"]: n["from"] for n in dados.get("normalized", [])}
    resultado = {}
    for pagina in dados["pages"].values():
        info = (pagina.get("imageinfo") or [None])[0]
        if not info:
            continue
        meta = info.get("extmetadata", {})
        licenca = sem_html(meta.get("LicenseShortName", {}).get("value"))
        if not licenca_livre(licenca):
            continue
        titulo = normalizados.get(pagina["title"], pagina["title"])
        resultado[titulo.removeprefix("File:")] = {
            "url": info["thumburl"].split("?")[0],
            "pagina": info["descriptionurl"],
            "autor": sem_html(meta.get("Artist", {}).get("value"))[:80] or "Wikimedia Commons",
            "licenca": licenca,
        }
    return resultado


def principal():
    lideres = pd.read_csv(LIDERES)
    candidatos = set(lideres[lideres.PTS >= PONTOS_MINIMOS].PLAYER_ID.astype(int))
    candidatos |= {d["jogador"] for d in json.loads(QUEM_FEZ.read_text(encoding="utf-8"))["desafios"]}
    imagens = {i: a for i, a in imagens_do_wikidata().items() if i in candidatos}
    arquivos = sorted(set(imagens.values()))
    achados = {}
    for k in range(0, len(arquivos), LOTE):
        achados.update(detalhes(arquivos[k:k + LOTE]))
        time.sleep(PAUSA)
    fotos = {str(i): achados[a.replace("_", " ")] for i, a in sorted(imagens.items()) if a.replace("_", " ") in achados}
    ARQUIVO.write_text(json.dumps(fotos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(candidatos)} candidatos; {len(imagens)} com imagem no Wikidata; {len(fotos)} com licença livre")


if __name__ == "__main__":
    principal()
