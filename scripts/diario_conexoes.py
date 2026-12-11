"""Gera o "What Connects Them?" dos jogos diários: 16 jogadores misturados, em 4 grupos de 4 com algo em comum.

As ligações estão em scripts/ligacoes.py. Cada desafio mistura nome, time e outras duas famílias, tem alguém que parece
caber em mais de um grupo e só uma divisão certa. Gera também os desafios do modo ilimitado.

Uso: python scripts/diario_conexoes.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date

from diario_carreira import PASTA_CARREIRAS, elegivel, publicados, total_de_pontos
from diario_maior_menor import perfil_curto
from diario_quadra import geracao
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar
from ligacoes import montar

PASTA = PASTA_DADOS / "conexoes"
ARQUIVO_INDICE = PASTA_DADOS / "conexoes.json"
ARQUIVO_ILIMITADO = PASTA_DADOS / "ilimitado" / "conexoes.json"
SEMENTE = 2047
ILIMITADOS = 500
POR_GRUPO = 4
# Uma ligação não volta nos próximos dias.
DESCANSO = 10
# Jogadores que parecem caber em mais de um grupo, em cada desafio.
PEGADINHAS = (1, 5)
# Quantos dos 16 podem caber numa ligação que não é de nenhum grupo: os times repetem muito, então têm mais folga.
SOBRA = {"time": 5}
SOBRA_PADRAO = 3


def divisoes(possiveis, grupos=4, por_grupo=POR_GRUPO, limite=2):
    """De quantas formas (até limite) dá para dividir os jogadores. possiveis: [os grupos em que cada um cabe]."""
    vagas = [por_grupo] * grupos
    ordem = sorted(possiveis, key=len)

    def contar(k):
        if k == len(ordem):
            return 1
        total = 0
        for g in ordem[k]:
            if vagas[g]:
                vagas[g] -= 1
                total += contar(k + 1)
                vagas[g] += 1
                if total >= limite:
                    break
        return total

    return contar(0)


def sortear_ligacoes(ligacoes, descansando, rng):
    """Uma de nome, uma de time e duas das outras famílias. O tipo é sorteado antes, para todos terem chance igual."""
    familias = ["nome", "time", *rng.sample(["premio", "origem", "curiosidade"], 2)]
    escolhidas = []
    for familia in familias:
        tipos = {}
        for ligacao in ligacoes:
            if ligacao.familia == familia and ligacao.chave not in descansando:
                tipos.setdefault(ligacao.tipo, []).append(ligacao)
        escolhidas.append(rng.choice(tipos[rng.choice(sorted(tipos))]))
    return escolhidas


def sortear_jogadores(candidatos, fama, rng):
    """4 jogadores; os mais famosos saem mais vezes."""
    chave = {i: rng.random() ** (1 / fama[i]) for i in sorted(candidatos)}
    return sorted(chave, key=chave.get, reverse=True)[:POR_GRUPO]


def montar_desafio(ligacoes, fama, rng, descansando=(), tentativas=5000):
    """[(ligação, [4 ids])]. Só devolve desafios com uma única divisão possível."""
    for _ in range(tentativas):
        escolhidas = sortear_ligacoes(ligacoes, descansando, rng)
        duvidas = frozenset().union(*(l.duvida for l in escolhidas))
        usados, grupos = set(), []
        for ligacao in sorted(escolhidas, key=lambda l: len(l.quem)):
            livres = ligacao.quem - usados - duvidas
            if len(livres) < POR_GRUPO:
                break
            ids = sortear_jogadores(livres, fama, rng)
            usados |= set(ids)
            grupos.append((ligacao, ids))
        if len(grupos) < 4:
            continue
        possiveis = [[g for g, (l, _) in enumerate(grupos) if i in l.quem] for i in usados]
        pegadinhas = sum(len(p) > 1 for p in possiveis)
        if not PEGADINHAS[0] <= pegadinhas <= PEGADINHAS[1] or divisoes(possiveis) != 1:
            continue
        chaves = {l.chave for l in escolhidas}
        if any(len(l.quem & usados) > SOBRA.get(l.tipo, SOBRA_PADRAO) for l in ligacoes if l.chave not in chaves):
            continue
        ordem = [l.chave for l in escolhidas]
        return sorted(grupos, key=lambda g: ordem.index(g[0].chave))
    raise RuntimeError("Não saiu nenhum desafio com uma única divisão.")


def grupos_em_json(desafio):
    return [{"en": l.en, "pt": l.pt, "jogadores": ids} for l, ids in desafio]


def montar_dias(dias, ligacoes, fama):
    prontos, usadas = [], []
    for numero in range(1, dias + 1):
        desafio = montar_desafio(ligacoes, fama, random.Random(f"{SEMENTE}-{numero}"),
                                 {c for dia in usadas[-DESCANSO:] for c in dia})
        usadas.append([l.chave for l, _ in desafio])
        prontos.append(desafio)
    return prontos


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)
    indice = json.loads(ARQUIVO_INDICE.read_text(encoding="utf-8")) if ARQUIVO_INDICE.exists() else None
    mantidos = publicados(inicio, date.today(), indice)

    candidatos = {int(a.stem): json.loads(a.read_text(encoding="utf-8")) for a in PASTA_CARREIRAS.glob("*.json")}
    candidatos = {i: d for i, d in sorted(candidatos.items())
                  if d["temporadas"] and elegivel(d) and geracao(d) is not None}
    ligacoes = montar(candidatos)
    fama = {i: total_de_pontos(d["temporadas"]) / 5000 + sum(p["DESCRIPTION"] == "NBA All-Star" for p in d["premios"])
            for i, d in candidatos.items()}
    perfis = {i: perfil_curto(i, d) for i, d in candidatos.items()}

    for numero, desafio in enumerate(montar_dias(args.dias, ligacoes, fama), start=1):
        if numero <= mantidos:
            continue
        ids = [i for _, quatro in desafio for i in quatro]
        random.Random(f"{SEMENTE}-ordem-{numero}").shuffle(ids)
        gravar(PASTA / f"{numero:04d}.json",
               {"grupos": grupos_em_json(desafio), "jogadores": [perfis[i] for i in ids]})
    for sobra in PASTA.glob("*.json"):
        if int(sobra.stem) > args.dias:
            sobra.unlink()
    gravar(ARQUIVO_INDICE, {"inicio": args.inicio, "dias": args.dias})

    rng = random.Random(SEMENTE + 1)
    desafios = [grupos_em_json(montar_desafio(ligacoes, fama, rng)) for _ in range(ILIMITADOS)]
    usados = sorted({i for grupos in desafios for g in grupos for i in g["jogadores"]})
    gravar(ARQUIVO_ILIMITADO, {"jogadores": [perfis[i] for i in usados], "desafios": desafios})
    print(f"{args.dias} dias a partir de {args.inicio} ({mantidos} mantidos), com {len(ligacoes)} ligações; "
          f"{len(desafios)} desafios no ilimitado")


if __name__ == "__main__":
    principal()
