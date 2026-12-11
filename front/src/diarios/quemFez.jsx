import { numero } from "../formato.js";

// Textos do "Quem fez essa linha?", do jogo diário e do ilimitado.

export function dataPorExtenso(iso, idioma) {
  return new Intl.DateTimeFormat(idioma === "pt" ? "pt-BR" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

// As seis pistas, na ordem em que abrem: a temporada já vem aberta e cada erro abre a próxima.
export function textosDasPistas(p, t) {
  const [nosso, deles] = p.placar;
  const time = <span translate="no">{p.time.nome}</span>;
  const rival = <span translate="no">{p.rival.nome}</span>;
  return [
    t(p.playoffs ? "pista_temporada_playoffs" : "pista_temporada_regular", { temporada: p.temporada }),
    t(p.venceu ? "pista_venceu" : "pista_perdeu", { nosso, deles }),
    t(p.em_casa ? "pista_rival_casa" : "pista_rival_fora", { rival }),
    t("pista_time", { time }),
    p.medias
      ? t("pista_medias", {
          pts: numero(p.medias.pts, 1),
          reb: numero(p.medias.reb, 1),
          ast: numero(p.medias.ast, 1),
          jogos: p.medias.jogos,
        })
      : t("pista_sem_medias"),
    t("pista_iniciais", { iniciais: <span translate="no">{p.iniciais}</span> }),
  ].map((texto, i) => ({ texto, titulo: t(`pista_titulo_${i + 1}`) }));
}
