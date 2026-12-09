"""Baixa da NBA, para cada jogador candidato do "Whose Career?", a carreira temporada por temporada, o perfil
(posição, draft, faculdade ou país, número da camisa) e os prêmios.

Candidatos: quem fez pelo menos PONTOS_MINIMOS pontos na carreira (de data/lideres/carreira_regular.csv; rode antes
scripts/coletar_lideres.py). Cada jogador vira um JSON em data/carreiras/ (fora do Git); quem já foi baixado é
pulado, então dá para parar e rodar de novo.

Uso: python scripts/coletar_carreiras.py
"""

import json
import time

import pandas as pd
from nba_api.stats.endpoints import commonplayerinfo, playerawards, playercareerstats

from banco import RAIZ_DO_PROJETO

PASTA_LIDERES = RAIZ_DO_PROJETO / "data" / "lideres"
PASTA = RAIZ_DO_PROJETO / "data" / "carreiras"
PONTOS_MINIMOS = 5000
TEMPO_LIMITE = 60
PAUSA = 0.6
TENTATIVAS = 3


def candidatos():
    carreira = pd.read_csv(PASTA_LIDERES / "carreira_regular.csv")
    return carreira[carreira.PTS >= PONTOS_MINIMOS].PLAYER_ID.astype(int).tolist()


def baixar(player_id):
    carreira = playercareerstats.PlayerCareerStats(player_id=player_id, per_mode36="Totals", timeout=TEMPO_LIMITE)
    time.sleep(PAUSA)
    perfil = commonplayerinfo.CommonPlayerInfo(player_id=player_id, timeout=TEMPO_LIMITE)
    time.sleep(PAUSA)
    premios = playerawards.PlayerAwards(player_id=player_id, timeout=TEMPO_LIMITE)
    time.sleep(PAUSA)
    return {
        "temporadas": carreira.get_normalized_dict()["SeasonTotalsRegularSeason"],
        "perfil": perfil.get_normalized_dict()["CommonPlayerInfo"][0],
        "premios": premios.get_normalized_dict()["PlayerAwards"],
    }


def principal():
    PASTA.mkdir(parents=True, exist_ok=True)
    ids = candidatos()
    faltam = [i for i in ids if not (PASTA / f"{i}.json").exists()]
    print(f"{len(ids)} candidatos; {len(faltam)} a baixar", flush=True)
    for k, player_id in enumerate(faltam, start=1):
        for tentativa in range(1, TENTATIVAS + 1):
            try:
                dados = baixar(player_id)
                break
            except Exception as erro:  # a API da NBA às vezes demora ou corta; espera e tenta de novo
                print(f"{player_id}: tentativa {tentativa} falhou ({erro})", flush=True)
                time.sleep(5 * tentativa)
        else:
            continue
        (PASTA / f"{player_id}.json").write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
        if k % 25 == 0:
            print(f"{k}/{len(faltam)}", flush=True)
    print("pronto", flush=True)


if __name__ == "__main__":
    principal()
