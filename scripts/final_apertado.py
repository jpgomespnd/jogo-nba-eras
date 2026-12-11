"""Decisões do último minuto de um jogo apertado: quem faz falta de propósito, quem segura a bola e quem chuta de 3.

Só o time que está PERDENDO faz falta de propósito, e só quando deixar o relógio correr é perder o jogo.
Quem está ganhando nunca faz: por 1, 2 ou 3 pontos, defende e evita mandar o adversário para a linha.
"""

from dataclasses import replace

SEGUNDOS_DECISIVOS = 60
# Além disto o jogo já está decidido e segue normal.
DIFERENCA_ALCANCAVEL = 8
# Falta de propósito só até duas posses atrás: mais do que isso, parar o jogo só aumenta a derrota.
DIFERENCA_PARA_FALTA = 6
RELOGIO_DE_POSSE = 24
# Perdendo por mais de uma posse, não dá para esperar os 24 segundos: a falta vem antes.
SEGUNDOS_PARA_DUAS_POSSES = 40
# Cada posse a recuperar custa uns segundos (a falta e o ataque seguinte); sem eles, não adianta parar o jogo.
SEGUNDOS_POR_POSSE = 4
# Defendendo a vantagem (ou o empate) no fim, o time evita a falta no arremesso.
CUIDADO_COM_A_FALTA = 0.4
# A defesa sabe que a bola de 3 vem: o arremesso sai marcado.
TRES_MARCADO = 0.85


def em_jogo(diferenca, restante):
    return 1 < restante <= SEGUNDOS_DECISIVOS and abs(diferenca) <= DIFERENCA_ALCANCAVEL


def posses_para_buscar(diferenca, tem_3):
    """Quantas cestas o time que perde precisa para ao menos empatar."""
    return -(-diferenca // (3 if tem_3 else 2))


def deve_fazer_falta(vantagem_do_ataque, restante, tem_3=True):
    """A defesa deve parar o jogo com falta? vantagem_do_ataque: pontos que o time com a bola tem de frente."""
    if vantagem_do_ataque <= 0 or vantagem_do_ataque > DIFERENCA_PARA_FALTA or restante <= 1:
        return False
    posses = posses_para_buscar(vantagem_do_ataque, tem_3)
    if posses == 1:
        # Com mais de 24 segundos, uma defesa normal ainda devolve a bola; com menos, o rival gasta o relógio todo.
        return restante <= RELOGIO_DE_POSSE
    return posses * SEGUNDOS_POR_POSSE <= restante <= SEGUNDOS_PARA_DUAS_POSSES


def duracao_da_posse(vantagem_do_ataque, restante, rng):
    """Segundos que o ataque leva para definir a posse."""
    if vantagem_do_ataque >= 0:
        # Ganhando, gasta o relógio; empatado no fim, segura para o último arremesso.
        if restante > RELOGIO_DE_POSSE:
            return rng.uniform(16, RELOGIO_DE_POSSE)
        return max(restante - rng.uniform(0, 4), 1) if vantagem_do_ataque == 0 else restante
    if vantagem_do_ataque >= -3 and restante <= 12:
        return max(restante - rng.uniform(0, 4), restante / 2)
    return min(rng.uniform(4, 12) if vantagem_do_ataque >= -3 else rng.uniform(3, 8), restante * 0.9)


def chance_de_chutar_de_3(a, vantagem_do_ataque, restante):
    if vantagem_do_ataque > -3 or a.tentativa_3 <= 0:
        return a.tentativa_3
    if vantagem_do_ataque == -3:
        desejo = 0.95 if restante <= RELOGIO_DE_POSSE else 0.5
    else:
        desejo = 0.6 if vantagem_do_ataque >= -5 else 0.85
    return max(a.tentativa_3, desejo)


def ataque_no_fim(a, vantagem_do_ataque, restante):
    """As probabilidades da posse, ajustadas ao placar e ao relógio."""
    de_3 = chance_de_chutar_de_3(a, vantagem_do_ataque, restante)
    marcado = TRES_MARCADO if de_3 > a.tentativa_3 else 1.0
    cuidado = CUIDADO_COM_A_FALTA if vantagem_do_ataque <= 0 and restante <= RELOGIO_DE_POSSE else 1.0
    return replace(a, tentativa_3=de_3, acerto_3=a.acerto_3 * marcado, lance_livre=a.lance_livre * cuidado)
