"""Decisões do último minuto de um jogo apertado: quem faz falta de propósito, quem segura a bola e quem chuta de 3.

Só o time que está PERDENDO faz falta de propósito, e só quando deixar o relógio correr é perder o jogo.
Quem está ganhando nunca faz: por 1, 2 ou 3 pontos, defende e evita mandar o adversário para a linha.
"""

from dataclasses import replace

SEGUNDOS_DECISIVOS = 60
# Além disto o jogo já está decidido e segue normal.
DIFERENCA_ALCANCAVEL = 8
# Falta de propósito só até duas posses atrás: mais do que isso, parar o jogo só aumenta a derrota.
# Este e os tempos abaixo foram ajustados para as margens finais baterem com as dos jogos reais do banco.
DIFERENCA_PARA_FALTA = 5
RELOGIO_DE_POSSE = 24
# Uma posse atrás: com menos do que isto, o rebote já consumiu o jogo e não dá nem para fazer a falta.
SEGUNDOS_MINIMOS = 3
# Duas posses atrás: a falta vem antes dos 24 segundos, mas precisa sobrar tempo para dois ataques.
DUAS_POSSES = (15, 30)
# A uma cesta do empate no fim, o ataque segura para o último arremesso, que sai com até esta sobra no relógio.
SEGUNDOS_DO_ULTIMO_ATAQUE = 14
SOBRA_DO_ULTIMO_ARREMESSO = 2.5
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
    if not 0 < vantagem_do_ataque <= DIFERENCA_PARA_FALTA:
        return False
    if posses_para_buscar(vantagem_do_ataque, tem_3) == 1:
        # Com mais de 24 segundos, uma defesa normal ainda devolve a bola; com menos, o rival gasta o relógio todo.
        return SEGUNDOS_MINIMOS <= restante <= RELOGIO_DE_POSSE
    de, ate = DUAS_POSSES
    return de <= restante <= ate


def ultimo_arremesso(restante, rng):
    return max(restante - rng.uniform(0, SOBRA_DO_ULTIMO_ARREMESSO), restante / 2)


def duracao_da_posse(vantagem_do_ataque, restante, rng, tem_3=True):
    """Segundos que o ataque leva para definir a posse."""
    if vantagem_do_ataque >= 0:
        # Ganhando, gasta o relógio; empatado no fim, segura para o último arremesso.
        if restante > RELOGIO_DE_POSSE:
            return rng.uniform(16, RELOGIO_DE_POSSE)
        return ultimo_arremesso(restante, rng) if vantagem_do_ataque == 0 else restante
    uma_cesta = posses_para_buscar(-vantagem_do_ataque, tem_3) == 1
    if uma_cesta and restante <= SEGUNDOS_DO_ULTIMO_ATAQUE:
        return ultimo_arremesso(restante, rng)
    return min(rng.uniform(4, 12) if uma_cesta else rng.uniform(3, 8), restante * 0.9)


def chance_de_chutar_de_3(a, vantagem_do_ataque, restante):
    if vantagem_do_ataque > -3 or a.tentativa_3 <= 0:
        return a.tentativa_3
    if vantagem_do_ataque == -3:
        # No último ataque só a bola de 3 empata; antes dele, uma cesta rápida de 2 também serve.
        desejo = 0.95 if restante <= SEGUNDOS_DO_ULTIMO_ATAQUE else 0.3
    else:
        desejo = 0.6 if vantagem_do_ataque >= -5 else 0.85
    return max(a.tentativa_3, desejo)


def ataque_no_fim(a, vantagem_do_ataque, restante):
    """As probabilidades da posse, ajustadas ao placar e ao relógio."""
    de_3 = chance_de_chutar_de_3(a, vantagem_do_ataque, restante)
    marcado = TRES_MARCADO if de_3 > a.tentativa_3 else 1.0
    cuidado = CUIDADO_COM_A_FALTA if vantagem_do_ataque <= 0 and restante <= RELOGIO_DE_POSSE else 1.0
    return replace(a, tentativa_3=de_3, acerto_3=a.acerto_3 * marcado, lance_livre=a.lance_livre * cuidado)
