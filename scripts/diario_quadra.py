"""Gera os dois jogos diários da quadra: "Which Way?" (caminho) e "Can You Nail It?" (cravar).

A quadra tem cinco linhas (uma por geração, pela temporada de estreia) e quatro jogadores em cada. Quem joga leva a
bola até a cesta escolhendo um por linha, e o passe só alcança o jogador da frente ou os vizinhos dele. Os números
(uma estatística de carreira) ficam escondidos até a escolha.
- caminho: somar o máximo.
- cravar: somar o mais perto possível de um alvo, que é sempre a soma de algum caminho.

Os jogadores são os do "Whose Career?" (data/carreiras/, com os mesmos cortes de pontos).
Uso: python scripts/diario_quadra.py [--inicio 2026-12-08] [--dias 365]
Os dias até hoje já publicados nunca mudam.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta

from diario_carreira import PASTA_CARREIRAS, elegivel, publicados
from diario_maior_menor import numeros, perfil_curto
from diarios import DIAS_PADRAO, INICIO_PADRAO, PASTA_DADOS, gravar

JOGOS = ["caminho", "cravar"]
SEMENTE = 2037
COLUNAS = 4
# Ano de estreia: [primeiro, último] de cada geração, da defesa para a cesta.
GERACOES = [(1990, 1999), (2000, 2009), (2010, 2014), (2015, 2017), (2018, 2099)]
ESTATISTICAS = ["pts", "reb", "ast", "fg3m", "pts_pj", "reb_pj", "ast_pj", "stl_pj", "blk_pj"]
TENTATIVAS = 500
# O melhor caminho precisa valer pelo menos isto a mais que o pior, para a escolha fazer diferença.
DIFERENCA_MINIMA = 1.5
# O alvo fica longe dos extremos: sorteado entre 10% e 90% do que dá para somar.
MARGEM_DO_ALVO = 0.1


def geracao(dados):
    """Índice da geração do jogador, ou None se ele estreou antes de todas."""
    ano = int(dados["temporadas"][0]["SEASON_ID"][:4])
    return next((i for i, (de, ate) in enumerate(GERACOES) if de <= ano <= ate), None)


def ao_alcance(coluna):
    return [c for c in range(coluna - 1, coluna + 2) if 0 <= c < COLUNAS]


def extremos(valores):
    """(menor, maior) soma entre todos os caminhos possíveis."""
    piores = melhores = valores[-1]
    for linha in reversed(valores[:-1]):
        piores = [v + min(piores[k] for k in ao_alcance(c)) for c, v in enumerate(linha)]
        melhores = [v + max(melhores[k] for k in ao_alcance(c)) for c, v in enumerate(linha)]
    return min(piores), max(melhores)


def caminhos(linhas):
    """Todos os caminhos possíveis, como tuplas de colunas."""
    todos = [(c,) for c in range(COLUNAS)]
    for _ in range(linhas - 1):
        todos = [(*p, c) for p in todos for c in ao_alcance(p[-1])]
    return todos


def sortear_alvo(valores, rng):
    """A soma de algum caminho, perto de um ponto sorteado entre a menor e a maior (sempre dá para cravar)."""
    pior, melhor = extremos(valores)
    folga = (melhor - pior) * MARGEM_DO_ALVO
    ponto = rng.uniform(pior + folga, melhor - folga)
    somas = {round(sum(linha[c] for linha, c in zip(valores, p)), 1) for p in caminhos(len(valores))}
    return min(sorted(somas), key=lambda soma: abs(soma - ponto))


def soma_gulosa(valores):
    """A soma de quem escolhe sempre o maior número ao alcance, sem olhar o que vem depois."""
    coluna = max(range(COLUNAS), key=lambda c: valores[0][c])
    soma = valores[0][coluna]
    for linha in valores[1:]:
        coluna = max(ao_alcance(coluna), key=lambda c: linha[c])
        soma += linha[coluna]
    return soma


def vale_a_pena(valores, jogo):
    """A escolha precisa fazer diferença. No caminho, ainda há armadilha: pegar sempre o maior do momento não basta."""
    pior, melhor = extremos(valores)
    if pior <= 0 or melhor / pior < DIFERENCA_MINIMA:
        return False
    return jogo == "cravar" or soma_gulosa(valores) < melhor - 1e-9


def montar_dia(jogadores, estatistica, jogo, rng):
    """jogadores: [{id: {estatistica: valor}} por geração]. Devolve (as cinco linhas de ids, os valores delas)."""
    com_numero = [[i for i, n in grupo.items() if estatistica in n] for grupo in jogadores]
    for _ in range(TENTATIVAS):
        linhas = [rng.sample(grupo, COLUNAS) for grupo in com_numero]
        valores = [[jogadores[g][i][estatistica] for i in linha] for g, linha in enumerate(linhas)]
        if vale_a_pena(valores, jogo):
            return linhas, valores
    raise ValueError(f"Não deu para montar um desafio de {jogo} em {estatistica}.")


def ordem_das_estatisticas(dias, rng):
    """Estatísticas em rodízio: cada volta passa por todas, numa ordem sorteada."""
    ordem = []
    while len(ordem) < dias:
        volta = list(ESTATISTICAS)
        rng.shuffle(volta)
        ordem += volta
    return ordem[:dias]


def estatistica_do_dia(ordem, numero, jogo):
    """Os dois jogos do mesmo dia nunca usam a mesma estatística."""
    i = ESTATISTICAS.index(ordem[numero - 1])
    return ESTATISTICAS[(i + len(ESTATISTICAS) // 2 * JOGOS.index(jogo)) % len(ESTATISTICAS)]


def gerar(jogo, inicio, dias, candidatos, jogadores):
    """Grava os dias do jogo e o índice; devolve quantos dias já publicados ficaram como estavam."""
    pasta, arquivo_indice = PASTA_DADOS / jogo, PASTA_DADOS / f"{jogo}.json"
    indice = json.loads(arquivo_indice.read_text(encoding="utf-8")) if arquivo_indice.exists() else None
    mantidos = publicados(inicio, date.today(), indice)
    ordem = ordem_das_estatisticas(dias, random.Random(SEMENTE))
    rng = random.Random(f"{SEMENTE}-{jogo}-{mantidos}")
    for numero in range(mantidos + 1, dias + 1):
        estatistica = estatistica_do_dia(ordem, numero, jogo)
        linhas, valores = montar_dia(jogadores, estatistica, jogo, rng)
        gravar(pasta / f"{numero:04d}.json", {
            "estatistica": estatistica,
            **({"alvo": sortear_alvo(valores, rng)} if jogo == "cravar" else {}),
            "linhas": [[{**perfil_curto(i, candidatos[i]), "valor": v} for i, v in zip(*linha)]
                       for linha in zip(linhas, valores)],
        })
    for sobra in pasta.glob("*.json"):
        if int(sobra.stem) > dias:
            sobra.unlink()
    gravar(arquivo_indice, {"inicio": inicio.isoformat(), "dias": dias})
    return mantidos


def principal():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--inicio", default=INICIO_PADRAO, help="dia #1 (AAAA-MM-DD)")
    parser.add_argument("--dias", type=int, default=DIAS_PADRAO, help="quantos dias gerar a partir do início")
    args = parser.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.inicio):
        parser.error("--inicio precisa ser AAAA-MM-DD")
    inicio = date.fromisoformat(args.inicio)
    candidatos = {int(a.stem): json.loads(a.read_text(encoding="utf-8")) for a in PASTA_CARREIRAS.glob("*.json")}
    candidatos = {i: d for i, d in sorted(candidatos.items()) if d["temporadas"] and elegivel(d)}
    jogadores = [{i: numeros(d) for i, d in candidatos.items() if geracao(d) == g} for g in range(len(GERACOES))]
    print(f"Jogadores por geração: {[len(g) for g in jogadores]}")
    for jogo in JOGOS:
        mantidos = gerar(jogo, inicio, args.dias, candidatos, jogadores)
        fim = inicio + timedelta(days=args.dias - 1)
        print(f"{jogo}: {args.dias} dias de {args.inicio} a {fim} ({mantidos} mantidos)")


if __name__ == "__main__":
    principal()
