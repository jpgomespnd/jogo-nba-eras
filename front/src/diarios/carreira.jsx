// Textos do "Whose Career?", do jogo diário e do ilimitado.

const PREMIOS = ["mvp", "mvp_finais", "titulos", "all_star", "all_nba", "dpoy", "calouro", "sexto_homem", "evolucao"];

export const traduzirPosicao = (posicao, t) =>
  posicao
    .split("-")
    .map((p) => t(`posicao_${p.toLowerCase()}`))
    .join(" / ");

export const textoDaOrigem = (p, t) =>
  [p.escola && t("carreira_escola", { escola: p.escola }), p.pais && t("carreira_pais", { pais: p.pais })]
    .filter(Boolean)
    .join(" · ");

export function textosDasPistas(p, t) {
  const premios = PREMIOS.filter((k) => p.premios[k]).map((k) => t(`premio_${k}`, { n: p.premios[k] }));
  return [
    p.posicao ? traduzirPosicao(p.posicao, t) : t("carreira_sem_dado"),
    textoDaOrigem(p, t) || t("carreira_sem_dado"),
    p.recorde
      ? t("carreira_recorde", { pts: p.recorde.pts, temporada: p.recorde.temporada })
      : t("carreira_sem_recorde"),
    premios.length ? premios.join(" · ") : t("carreira_sem_premios"),
    <span key="i" translate="no">
      {p.iniciais}
    </span>,
  ].map((texto, i) => ({ texto, titulo: t(`carreira_pista_${i + 1}`) }));
}
