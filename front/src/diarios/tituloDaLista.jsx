// Título e subtítulo da lista do dia, montados nos dois idiomas a partir do tipo de lista.
export function tituloDaLista(dia, t) {
  const estat = t(`top100_estat_${dia.estatistica}`);
  if (dia.tipo === "carreira") {
    return {
      titulo: t(dia.fase === "playoffs" ? "top100_carreira_playoffs" : "top100_carreira", { estat }),
      sub: dia.desde ? t("top100_desde_registro", { desde: dia.desde }) : t("top100_sub_carreira"),
    };
  }
  if (dia.tipo === "franquia") {
    return {
      titulo: t("top100_franquia", { estat, time: <span translate="no">{dia.time.nome}</span> }),
      sub: t("top100_sub_franquia", { desde: dia.desde ?? "1970-71" }),
    };
  }
  // As listas daqui para baixo só existem no modo ilimitado.
  if (dia.tipo === "media") {
    return {
      titulo: t("top100_media", { estat, temporada: dia.temporada }),
      sub: t("top100_sub_media", { n: dia.jogos }),
    };
  }
  const fase = t(dia.fase === "playoffs" ? "playoffs" : "temporada_regular");
  if (dia.tipo === "decada") {
    return {
      titulo: t(dia.fase === "playoffs" ? "top100_decada_playoffs" : "top100_decada", { estat, decada: dia.decada }),
      sub: t("top100_sub_decada", { fase, de: dia.de, ate: dia.ate }),
    };
  }
  if (dia.tipo === "seculo") {
    return {
      titulo: t(dia.fase === "playoffs" ? "top100_seculo_playoffs" : "top100_seculo", { estat }),
      sub: t("top100_sub_seculo", { fase, de: dia.de }),
    };
  }
  if (dia.tipo === "ativos") {
    return { titulo: t("top100_ativos", { estat }), sub: t("top100_sub_ativos", { temporada: dia.temporada }) };
  }
  return { titulo: t("top100_temporada", { estat, temporada: dia.temporada }), sub: t("top100_sub_temporada") };
}
