import { numero } from "../formato.js";
import { textoDaOrigem, traduzirPosicao } from "./carreira.jsx";

// Textos do "Quem fez essa linha?", do jogo diário e do ilimitado.

// Palpite especial: o jogador pulou a pista (gasta um palpite e abre a próxima).
export const PULOU_A_PISTA = 0;

export function dataPorExtenso(iso, idioma) {
  return new Intl.DateTimeFormat(idioma === "pt" ? "pt-BR" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

// As seis pistas, na ordem em que abrem: a temporada já vem aberta e cada erro (ou pista pulada) abre a próxima.
export function textosDasPistas(p, t) {
  const time = <span translate="no">{p.time.nome}</span>;
  return [
    t(p.playoffs ? "pista_temporada_playoffs" : "pista_temporada_regular", { temporada: p.temporada }),
    p.medias
      ? t("pista_medias", {
          pts: numero(p.medias.pts, 1),
          reb: numero(p.medias.reb, 1),
          ast: numero(p.medias.ast, 1),
          jogos: p.medias.jogos,
        })
      : t("pista_sem_medias"),
    (p.perfil && textoDaOrigem(p.perfil, t)) || t("carreira_sem_dado"),
    p.perfil?.posicao ? traduzirPosicao(p.perfil.posicao, t) : t("carreira_sem_dado"),
    t("pista_time", { time }),
    t("pista_iniciais", { iniciais: <span translate="no">{p.iniciais}</span> }),
  ].map((texto, i) => ({ texto, titulo: t(`pista_titulo_${i + 1}`) }));
}
