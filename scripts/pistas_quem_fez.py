"""Acrescenta o perfil do jogador às pistas do "Quem fez essa linha?" (diário e ilimitado).

O perfil vem de data/carreiras/<id>.json (scripts/coletar_carreiras.py); quem ainda não tem o arquivo é baixado
da NBA aqui mesmo. Cada desafio ganha em pistas.perfil: posicao, escola (faculdade) e pais.
Só acrescenta: a linha, o jogo e as outras pistas de cada dia continuam iguais.

Uso: python scripts/pistas_quem_fez.py (diarios.py e ilimitado.py também chamam completar_arquivo no fim)
"""

import json
import time

from coletar_carreiras import PASTA, TENTATIVAS, baixar
from diarios import ARQUIVO_QUEM_FEZ, PASTA_DADOS, gravar

ARQUIVO_ILIMITADO = PASTA_DADOS / "ilimitado" / "quem-fez.json"


def dados_do_jogador(player_id):
    arquivo = PASTA / f"{player_id}.json"
    if not arquivo.exists():
        for tentativa in range(1, TENTATIVAS + 1):
            try:
                dados = baixar(player_id)
                break
            except Exception as erro:  # a API da NBA às vezes demora ou corta; espera e tenta de novo
                print(f"{player_id}: tentativa {tentativa} falhou ({erro})", flush=True)
                time.sleep(5 * tentativa)
        else:
            return None
        PASTA.mkdir(parents=True, exist_ok=True)
        arquivo.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    return json.loads(arquivo.read_text(encoding="utf-8"))


def perfil(dados):
    p = dados["perfil"]
    return {"posicao": p.get("POSITION") or None, "escola": p.get("SCHOOL") or None, "pais": p.get("COUNTRY") or None}


def completar(desafios):
    """Põe pistas.perfil em cada desafio (no lugar). Devolve quantos ficaram sem perfil."""
    cache, sem = {}, 0
    for d in desafios:
        if d["jogador"] not in cache:
            cache[d["jogador"]] = dados_do_jogador(d["jogador"])
        dados = cache[d["jogador"]]
        d["pistas"]["perfil"] = perfil(dados) if dados else None
        sem += dados is None
    return sem


def completar_arquivo(arquivo):
    dados = json.loads(arquivo.read_text(encoding="utf-8"))
    desafios = dados["desafios"] if isinstance(dados, dict) else dados
    sem = completar(desafios)
    gravar(arquivo, dados)
    print(f"{arquivo.name}: {len(desafios)} desafios, {sem} sem perfil", flush=True)


def principal():
    completar_arquivo(ARQUIVO_QUEM_FEZ)
    completar_arquivo(ARQUIVO_ILIMITADO)


if __name__ == "__main__":
    principal()
