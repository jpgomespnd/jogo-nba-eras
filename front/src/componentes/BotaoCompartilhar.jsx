import { useEffect, useState } from "react";
import { compartilhar, linkDaSerie } from "../compartilhar.js";
import { numero, rotuloDaEra } from "../formato.js";
import { useTexto } from "../idioma.js";

const TEMPO_DO_AVISO = 2500;

// Texto curto da série terminada: quem venceu quem, placar, era e MVP. O link vai à parte.
function textoDaSerie(serie, t) {
  const { time_a: a, time_b: b, jogos } = serie;
  const [vencedor, perdedor] = serie.vencedor === "a" ? [a, b] : [b, a];
  const ultimo = jogos.at(-1);
  const partes = [
    t("compartilhar_resultado_texto", {
      vencedor: t("time_da_temporada", { nome: vencedor.nome, temporada: vencedor.temporada }),
      perdedor: t("time_da_temporada", { nome: perdedor.nome, temporada: perdedor.temporada }),
      placar: `4-${Math.min(ultimo.vitorias_a, ultimo.vitorias_b)}`,
      era: rotuloDaEra(serie.era).toLowerCase(),
    }),
  ];
  if (serie.mvp) partes.push(t("compartilhar_mvp_texto", { mvp: serie.mvp.jogador, pts: numero(serie.mvp.pontos, 1) }));
  partes.push(t("compartilhar_chamada"));
  return partes.join(" ");
}

// "Compartilhar resultado": folha de compartilhar no celular, cópia para a área de transferência no computador.
export default function BotaoCompartilhar({ serie }) {
  const t = useTexto();
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = setTimeout(() => setAviso(null), TEMPO_DO_AVISO);
    return () => clearTimeout(sumir);
  }, [aviso]);

  async function aoClicar() {
    const confronto = {
      temporada_a: serie.time_a.temporada,
      time_a: serie.time_a.id,
      temporada_b: serie.time_b.temporada,
      time_b: serie.time_b.id,
      era: serie.era,
      mando: serie.mando,
    };
    const resultado = await compartilhar({ texto: textoDaSerie(serie, t), link: linkDaSerie(confronto, serie.semente) });
    if (resultado === "copiado" || resultado === "falhou") setAviso(resultado);
  }

  return (
    <>
      <button className={`botao botao-compartilhar ${aviso ? `aviso-${aviso}` : ""}`} onClick={aoClicar}>
        {aviso === "copiado" ? t("copiado") : aviso === "falhou" ? t("nao_copiou") : t("compartilhar_resultado")}
      </button>
      <span className="visualmente-oculto" role="status">
        {aviso === "copiado" ? t("copiado_aviso") : aviso === "falhou" ? t("nao_copiou") : ""}
      </span>
    </>
  );
}
