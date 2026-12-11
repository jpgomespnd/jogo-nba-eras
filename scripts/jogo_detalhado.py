"""Um jogo posse a posse com jogadores: box score, relógio e a narração de cada lance.

As probabilidades de cada posse são as mesmas do simulador validado; o elenco só decide quem fez cada coisa.
"""

import numpy as np
import pandas as pd

from elenco import escolher
from final_apertado import RELOGIO_DE_POSSE, ataque_no_fim, deve_fazer_falta, duracao_da_posse, em_jogo
from textos import texto as t
from simulador import AMORTECIMENTO, DESVIO_RITMO, ataque, ritmo_do_jogo, saldo_por_posse, vantagem_da_casa

LIMITE_FALTAS = 6
FICA_NO_BANCO = 0.5
SEGUNDOS_QUARTO = 720
SEGUNDOS_PRORROGACAO = 300
ESTATISTICAS = ["pts", "fgm", "fga", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "ast", "stl", "blk", "tov", "pf"]


class Lado:
    def __init__(self, sigla, time, adversario, liga, elenco, taxas, idioma="en"):
        self.sigla = sigla
        self.idioma = idioma
        self.ataque = ataque(time, adversario, liga)
        self.elenco = elenco
        self.taxas = taxas
        completos = list(elenco["jogadores"].player_name)
        sobrenomes = [n.split(" ")[-1] for n in completos]
        self.nomes = [s if sobrenomes.count(s) == 1 else n for s, n in zip(sobrenomes, completos)]
        self.box = {e: np.zeros(len(self.nomes), dtype=int) for e in ESTATISTICAS}
        self.eliminado_em = {}
        self.segundo = 0.0

    def peso(self, taxa):
        p = self.elenco["pesos"][taxa].copy()
        # Pendurado em faltas (2 no 1º quarto, 3 no 2º, 4 no 3º, 5 no 4º): vai mais para o banco.
        limite = min(int(self.segundo // SEGUNDOS_QUARTO) + 2, LIMITE_FALTAS - 1)
        p[self.box["pf"] >= limite] *= FICA_NO_BANCO
        for i in self.eliminado_em:
            p[i] = 0.0
        return p


def falta(defesa, segundo, lances, rng):
    i = escolher(defesa.peso("pf"), rng)
    if i is None:
        return None
    defesa.box["pf"][i] += 1
    if defesa.box["pf"][i] == LIMITE_FALTAS:
        defesa.eliminado_em[i] = segundo
        lances.append(t(defesa.idioma, "eliminado", a=defesa.nomes[i], sigla=defesa.sigla))
    return i


def cobrar_lances_livres(atk, i, rng):
    chance = min(atk.ataque.acerto_ll * atk.elenco["rel_ll"][i], 0.98)
    acertos = int(rng.random() < chance) + int(rng.random() < chance)
    atk.box["fta"][i] += 2
    atk.box["ftm"][i] += acertos
    atk.box["pts"][i] += acertos
    return acertos


def falta_proposital(atk, defesa, segundo, rng):
    """A defesa para o jogo com falta; quem ganha põe a bola na mão de quem cobra bem. Devolve o mesmo que posse."""
    atk.segundo = defesa.segundo = segundo
    eliminado = []
    j = falta(defesa, segundo, eliminado, rng)
    i = escolher(atk.peso("fta") * np.asarray(atk.elenco["rel_ll"]) ** 4, rng)
    acertos = cobrar_lances_livres(atk, i, rng)
    texto = t(atk.idioma, "falta_proposital", b=defesa.nomes[j], a=atk.nomes[i], n=acertos)
    return acertos, eliminado + [texto], atk.nomes[i] if acertos else None


def posse(atk, defesa, fator, segundo, rng, a=None):
    """Joga uma posse; devolve os pontos, os textos dos lances e quem fez a cesta (ou None).

    a: probabilidades do ataque nesta posse, se diferentes das normais do time (final apertado).
    """
    a, idioma = a or atk.ataque, atk.idioma
    atk.segundo = defesa.segundo = segundo
    lances = []
    if rng.random() < defesa.taxas["faltas_extras_por_posse"]:
        falta(defesa, segundo, lances, rng)

    if rng.random() < a.tov:
        i = escolher(atk.peso("tov"), rng)
        atk.box["tov"][i] += 1
        texto = t(idioma, "perda", a=atk.nomes[i])
        if rng.random() < defesa.taxas["roubo_por_desperdicio"]:
            j = escolher(defesa.peso("stl"), rng)
            defesa.box["stl"][j] += 1
            texto += t(idioma, "roubo", b=defesa.nomes[j])
        return 0, lances + [texto], None

    while True:
        if rng.random() < a.lance_livre:
            i = escolher(atk.peso("fta"), rng)
            falta(defesa, segundo, lances, rng)
            acertos = cobrar_lances_livres(atk, i, rng)
            return acertos, lances + [t(idioma, "lances_livres", a=atk.nomes[i], n=acertos)], atk.nomes[i] if acertos else None

        de_3 = rng.random() < a.tentativa_3
        i = escolher(atk.peso("fg3a" if de_3 else "fg2a"), rng)
        base = a.acerto_3 * atk.elenco["rel_3"][i] if de_3 else a.acerto_2 * atk.elenco["rel_2"][i]
        atk.box["fga"][i] += 1
        atk.box["fg3a"][i] += de_3
        tipo = "3" if de_3 else "2"
        if rng.random() < min(base * fator, 0.95):
            valor = 3 if de_3 else 2
            atk.box["fgm"][i] += 1
            atk.box["fg3m"][i] += de_3
            atk.box["pts"][i] += valor
            texto = t(idioma, f"acerta_{tipo}", a=atk.nomes[i])
            if rng.random() < atk.taxas["assistencia_por_cesta"]:
                j = escolher(atk.peso("ast"), rng, excluir=i)
                if j is not None:
                    atk.box["ast"][j] += 1
                    texto += t(idioma, "assistencia", b=atk.nomes[j])
            return valor, lances + [texto], atk.nomes[i]

        texto = t(idioma, f"erra_{tipo}", a=atk.nomes[i])
        if rng.random() < defesa.taxas["toco_por_erro"]:
            j = escolher(defesa.peso("blk"), rng)
            defesa.box["blk"][j] += 1
            texto += t(idioma, "toco", b=defesa.nomes[j])
        if rng.random() < a.rebote_of:
            j = escolher(atk.peso("oreb"), rng)
            atk.box["oreb"][j] += 1
            lances.append(texto + t(idioma, "rebote_ofensivo", b=atk.nomes[j]))
            continue
        j = escolher(defesa.peso("dreb"), rng)
        defesa.box["dreb"][j] += 1
        return 0, lances + [texto + t(idioma, "rebote", b=defesa.nomes[j])], None


def relogio(segundo):
    if segundo < 4 * SEGUNDOS_QUARTO:
        periodo, restante = int(segundo // SEGUNDOS_QUARTO) + 1, SEGUNDOS_QUARTO - segundo % SEGUNDOS_QUARTO
        nome = f"Q{periodo}"
    else:
        extra = segundo - 4 * SEGUNDOS_QUARTO
        periodo, restante = int(extra // SEGUNDOS_PRORROGACAO) + 1, SEGUNDOS_PRORROGACAO - extra % SEGUNDOS_PRORROGACAO
        nome = "OT" if periodo == 1 else f"{periodo}OT"
    restante = int(round(restante))
    return nome, f"{restante // 60}:{restante % 60:02d}"


def montar_box(lado, duracao_minutos):
    jogadores = lado.elenco["jogadores"]
    minutos = jogadores.minutos.to_numpy() * duracao_minutos / 48
    for i, segundo in lado.eliminado_em.items():
        minutos[i] *= segundo / (duracao_minutos * 60)
    livres = [i for i in range(len(minutos)) if i not in lado.eliminado_em]
    falta_distribuir = 5 * duracao_minutos - minutos.sum()
    minutos[livres] += falta_distribuir * minutos[livres] / minutos[livres].sum()

    box = pd.DataFrame({"Jogador": jogadores.player_name, "MIN": np.round(minutos).astype(int)})
    b = lado.box
    box["PTS"] = b["pts"]
    box["REB"] = b["oreb"] + b["dreb"]
    box["AST"] = b["ast"]
    box["ROB"] = b["stl"]
    box["TOC"] = b["blk"]
    box["ERR"] = b["tov"]
    box["FAL"] = b["pf"]
    box["ARR"] = [f"{m}-{t}" for m, t in zip(b["fgm"], b["fga"])]
    box["3P"] = [f"{m}-{t}" for m, t in zip(b["fg3m"], b["fg3a"])]
    box["LL"] = [f"{m}-{t}" for m, t in zip(b["ftm"], b["fta"])]
    box["eliminado"] = [i in lado.eliminado_em for i in range(len(box))]
    return box


def jogar_detalhado(casa, fora, liga, elenco_casa, elenco_fora, taxas_casa, taxas_fora, rng,
                    neutro=False, peso_mando=1.0, siglas=("CASA", "FORA"), idioma="en"):
    vantagem = vantagem_da_casa(casa, fora, liga, neutro, peso_mando)
    lado_casa = Lado(siglas[0], casa, fora, liga, elenco_casa, taxas_casa, idioma)
    lado_fora = Lado(siglas[1], fora, casa, liga, elenco_fora, taxas_fora, idioma)
    esperado = saldo_por_posse(lado_casa.ataque, lado_fora.ataque, vantagem)
    ritmo = ritmo_do_jogo(casa, fora, liga)

    placar = {"casa": 0, "fora": 0}
    lances = []

    def registrar(quem, atk, segundo, resultado):
        pontos, textos, autor = resultado
        placar[quem] += pontos
        periodo, tempo = relogio(segundo)
        for n, texto in enumerate(textos, start=1):
            # Os pontos e o autor da cesta ficam no último texto (o lance que encerrou a posse).
            ultimo = n == len(textos)
            lances.append({"segundo": segundo, "periodo": periodo, "relogio": tempo, "time": atk.sigla, "texto": texto,
                           "pontos": pontos if ultimo else 0, "autor": autor if ultimo else None,
                           "placar_casa": placar["casa"], "placar_fora": placar["fora"]})

    def jogar_final_apertado(fim, restante, quem):
        """O resto do período no relógio de verdade, com as decisões de quem ganha e de quem perde."""
        lados = {"casa": (lado_casa, 1 + vantagem), "fora": (lado_fora, 1 - vantagem)}
        while restante > 1:
            outro = "fora" if quem == "casa" else "casa"
            (atk, fator), defesa = lados[quem], lados[outro][0]
            na_frente = placar[quem] - placar[outro]
            tem_3 = atk.ataque.tentativa_3 > 0
            com_falta = deve_fazer_falta(na_frente, restante, tem_3)
            if not com_falta and na_frente > 0 and restante <= RELOGIO_DE_POSSE:
                # Quem ganha está com a bola e ninguém para o jogo: o tempo acaba.
                return
            antes = restante
            restante -= rng.uniform(1, 4) if com_falta else duracao_da_posse(na_frente, restante, rng, tem_3)
            segundo = min(fim - restante, fim - 1)
            resultado = (falta_proposital(atk, defesa, segundo, rng) if com_falta else
                         posse(atk, defesa, fator, segundo, rng, ataque_no_fim(atk.ataque, na_frente, antes)))
            registrar(quem, atk, segundo, resultado)
            quem = outro

    def jogar_periodo(inicio, segundos, posses):
        fim = inicio + segundos
        duracao = segundos / (2 * posses)
        diferenca_inicial = placar["casa"] - placar["fora"]
        for k in range(posses):
            for quem, atk, defesa in (("casa", lado_casa, lado_fora), ("fora", lado_fora, lado_casa)):
                segundo = inicio + (2 * k + (quem == "fora") + 1) * duracao
                restante = fim - segundo + duracao
                if em_jogo(placar["casa"] - placar["fora"], restante):
                    return jogar_final_apertado(fim, restante, quem)
                sorte = (placar["casa"] - placar["fora"] - diferenca_inicial - k * esperado) / 100
                ajuste = vantagem - AMORTECIMENTO * sorte
                fator = 1 + ajuste if quem == "casa" else 1 - ajuste
                segundo = min(segundo, fim - 1)
                registrar(quem, atk, segundo, posse(atk, defesa, fator, segundo, rng))

    posses = max(int(round(rng.normal(ritmo, DESVIO_RITMO))), 60)
    jogar_periodo(0, 4 * SEGUNDOS_QUARTO, posses)
    prorrogacoes = 0
    while placar["casa"] == placar["fora"]:
        jogar_periodo(4 * SEGUNDOS_QUARTO + prorrogacoes * SEGUNDOS_PRORROGACAO, SEGUNDOS_PRORROGACAO,
                      max(int(round(ritmo * 5 / 48)), 1))
        prorrogacoes += 1

    duracao = 48 + 5 * prorrogacoes
    return {
        "pts_casa": placar["casa"], "pts_fora": placar["fora"], "prorrogacoes": prorrogacoes,
        "box_casa": montar_box(lado_casa, duracao), "box_fora": montar_box(lado_fora, duracao), "lances": lances,
    }
