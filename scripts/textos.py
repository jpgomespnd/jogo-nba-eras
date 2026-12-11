"""Textos que a API gera (narração, manchetes, destaques, selos e eras), em inglês e português.

Os campos entre chaves são preenchidos por texto(idioma, chave, ...). A simulação é a mesma nos dois idiomas:
só muda como cada lance é contado.
"""

IDIOMAS = ("en", "pt")

TEXTOS = {
    "en": {
        # Narração do jogo detalhado
        "perda": "Turnover by {a}",
        "roubo": ", stolen by {b}",
        "lances_livres": "{a} makes {n} of 2 free throws",
        "falta_proposital": "Intentional foul by {b}; {a} makes {n} of 2 free throws",
        "acerta_3": "{a} makes a 3-pointer",
        "acerta_2": "{a} makes a 2-pointer",
        "assistencia": " (assist: {b})",
        "erra_3": "{a} misses a 3-pointer",
        "erra_2": "{a} misses a 2-pointer",
        "toco": ", blocked by {b}",
        "rebote_ofensivo": "; offensive rebound by {b}",
        "rebote": "; rebound by {b}",
        "eliminado": "{a} ({sigla}) fouls out",
        # Manchete
        "marca": "{a} scores {pts}",
        "com_bolas_de_3": " with {n} threes",
        "com_rebotes": " and grabs {n} rebounds",
        "com_assistencias": " and dishes out {n} assists",
        "vence_jogo": "{feito} as {time} win Game {numero}",
        "prorrogacao": " in overtime",
        "prorrogacoes": " in {n} overtimes",
        # Destaques: o texto e o selo curto
        "50_pontos": "{quem} erupts for {pts} points",
        "40_pontos": "{pts}-point night for {quem}",
        "triplo_duplo": "Triple-double for {quem}: {pts} pts, {reb} reb, {ast} ast",
        "20_20": "{quem} owns the paint: {pts} points and {reb} rebounds",
        "20_rebotes": "{quem} grabs {reb} rebounds",
        "assistencias": "{quem} dishes out {ast} assists",
        "bolas_de_3": "{quem} drains {n} threes",
        "tocos": "{quem} swats {n} shots",
        "roubos": "{quem} racks up {n} steals",
        "decisivo": "{a} ({sigla}) puts it away with {relogio} left",
        "decisivo_estouro": "{a} ({sigla}) wins it at the buzzer",
        "selo_50_pontos": "50 points",
        "selo_40_pontos": "40 points",
        "selo_triplo_duplo": "triple-double",
        "selo_20_20": "20-20",
        "selo_20_rebotes": "20 rebounds",
        "selo_assistencias": "assists",
        "selo_bolas_de_3": "from downtown",
        "selo_tocos": "blocks",
        "selo_roubos": "steals",
        "selo_decisivo": "clutch",
        "selo_decisivo_estouro": "game winner",
    },
    "pt": {
        "perda": "Perda de bola de {a}",
        "roubo": ", roubada por {b}",
        "lances_livres": "{a} converte {n} de 2 lances livres",
        "falta_proposital": "Falta proposital de {b}; {a} converte {n} de 2 lances livres",
        "acerta_3": "{a} acerta uma bola de 3",
        "acerta_2": "{a} acerta um arremesso de 2",
        "assistencia": " (assistência: {b})",
        "erra_3": "{a} erra uma bola de 3",
        "erra_2": "{a} erra um arremesso de 2",
        "toco": ", toco de {b}",
        "rebote_ofensivo": "; rebote ofensivo de {b}",
        "rebote": "; rebote de {b}",
        "eliminado": "{a} ({sigla}) é eliminado por faltas",
        "marca": "{a} marca {pts} pontos",
        "com_bolas_de_3": " com {n} bolas de 3",
        "com_rebotes": " e pega {n} rebotes",
        "com_assistencias": " e dá {n} assistências",
        "vence_jogo": "{feito} e {time} vence o jogo {numero}",
        "prorrogacao": " na prorrogação",
        "prorrogacoes": " em {n} prorrogações",
        "50_pontos": "{quem} explode com {pts} pontos",
        "40_pontos": "Noite de {pts} pontos para {quem}",
        "triplo_duplo": "Triplo-duplo de {quem}: {pts} pts, {reb} reb, {ast} ast",
        "20_20": "{quem} domina o garrafão: {pts} pontos e {reb} rebotes",
        "20_rebotes": "{quem} pega {reb} rebotes",
        "assistencias": "{quem} distribui {ast} assistências",
        "bolas_de_3": "{quem} acerta {n} bolas de 3",
        "tocos": "{quem} dá {n} tocos",
        "roubos": "{quem} rouba {n} bolas",
        "decisivo": "{a} ({sigla}) decide o jogo a {relogio} do fim",
        "decisivo_estouro": "{a} ({sigla}) vence no estouro do cronômetro",
        "selo_50_pontos": "50 pontos",
        "selo_40_pontos": "40 pontos",
        "selo_triplo_duplo": "triplo-duplo",
        "selo_20_20": "20-20",
        "selo_20_rebotes": "20 rebotes",
        "selo_assistencias": "assistências",
        "selo_bolas_de_3": "chuva de 3",
        "selo_tocos": "tocos",
        "selo_roubos": "roubos",
        "selo_decisivo": "decisivo",
        "selo_decisivo_estouro": "cesta da vitória",
    },
}

# Selos de estilo do time (tela de escolha) e eras, pela chave usada em api.py e eras.py.
ESTILOS = {
    "en": {
        "ataque": "Elite offense", "defesa": "Elite defense", "volume_3": "Three-point bombers",
        "mira_3": "Deadly from deep", "rebote_of": "Owns the offensive glass", "rebote_def": "Locks down the defensive glass",
        "correria": "Run and gun", "cadencia": "Grind-it-out pace", "cuida": "Takes care of the ball",
        "rouba": "Ball-hawking defense", "linha": "Lives at the free-throw line", "garrafao": "Wall in the paint",
        "perimetro": "Shuts down the arc",
    },
    "pt": {
        "ataque": "Ataque de elite", "defesa": "Defesa de elite", "volume_3": "Chuva de bolas de 3",
        "mira_3": "Mortal de longe", "rebote_of": "Dono do rebote ofensivo", "rebote_def": "Fecha o rebote defensivo",
        "correria": "Correria", "cadencia": "Jogo cadenciado", "cuida": "Cuida da bola",
        "rouba": "Defesa que rouba bolas", "linha": "Vive na linha de lance livre", "garrafao": "Muralha no garrafão",
        "perimetro": "Fecha o perímetro",
    },
}

ROTULOS_ERAS = {
    "en": {"anos 70": "1970s", "anos 80": "1980s", "anos 90": "1990s", "anos 2000": "2000s", "anos 2010": "2010s", "anos 2020": "2020s"},
    "pt": {"anos 70": "Anos 70", "anos 80": "Anos 80", "anos 90": "Anos 90", "anos 2000": "Anos 2000", "anos 2010": "Anos 2010", "anos 2020": "Anos 2020"},
}

DESCRICOES_ERAS = {
    "en": {
        "anos 70": "No three-point line yet: everything happens inside the arc. A pace no later era comes close to, about 110 possessions per game, lots of turnovers and a 2-point shot worth just 0.92 points.",
        "anos 80": "Showtime and the fast break, with the highest offensive rebounding rate on record. The three-point line arrives in 1979-80 but barely gets used: 4% of shots, worth 0.85 points, less than a two (0.99).",
        "anos 90": "Slow, physical and hand-checking. Few threes: a 2-point shot was worth 0.96 points and a 3 was worth 1.03, so teams that let it fly exploited an edge the league ignored.",
        "anos 2000": "The slowest pace in history and suffocating defenses. Hand-checking ends in 2004 and three-point volume starts to climb.",
        "anos 2010": "Spacing and the three-point revolution, with almost 30% of shots from deep by the end of the decade.",
        "anos 2020": "High pace and 40% of shots from three. A two and a three are worth the same: about 1.08 points per shot.",
    },
    "pt": {
        "anos 70": "Ainda não existe a linha de 3: tudo acontece dentro do garrafão e da meia distância. Um ritmo que nenhuma era seguinte alcança, cerca de 110 posses por jogo, muitas perdas de bola e um arremesso de 2 que valia só 0,92 ponto.",
        "anos 80": "Showtime e contra-ataque, com o maior índice de rebote ofensivo já registrado. A linha de 3 chega em 1979-80, mas quase ninguém usa: 4% dos arremessos, valendo 0,85 ponto, menos que o de 2 (0,99).",
        "anos 90": "Jogo lento e físico, com hand-checking e poucas bolas de 3. O arremesso de 2 valia 0,96 ponto e o de 3 valia 1,03: quem chutava de longe explorava uma vantagem que a liga ignorava.",
        "anos 2000": "O ritmo mais baixo da história e defesas sufocantes. O hand-checking acaba em 2004 e o volume de 3 começa a subir.",
        "anos 2010": "Spacing e a revolução da bola de 3, com quase 30% dos arremessos de longe no fim da década.",
        "anos 2020": "Ritmo alto e 40% dos arremessos de 3. Arremesso de 2 e de 3 valem o mesmo: cerca de 1,08 ponto.",
    },
}


def texto(idioma, chave, **campos):
    return TEXTOS[idioma][chave].format(**campos)
