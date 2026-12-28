import { useEffect, useState } from "react";
import { compartilhar } from "../compartilhar.js";
import { useTexto } from "../idioma.js";
import { linkDoDiario } from "./base.js";

const TEMPO_DO_AVISO = 2500;

// Compartilha o resultado de um jogo diário (sem spoiler) com o link que abre o jogo de hoje.
export default function BotaoCompartilharDiario({ jogo, texto, rotulo }) {
  const t = useTexto();
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = setTimeout(() => setAviso(null), TEMPO_DO_AVISO);
    return () => clearTimeout(sumir);
  }, [aviso]);

  async function aoClicar() {
    const deu = await compartilhar({ texto, link: linkDoDiario(jogo) });
    if (deu === "copiado" || deu === "falhou") setAviso(deu);
  }

  return (
    <>
      <button className={`botao botao-principal botao-compartilhar ${aviso ? `aviso-${aviso}` : ""}`} onClick={aoClicar}>
        {aviso === "copiado" ? t("copiado") : aviso === "falhou" ? t("nao_copiou") : (rotulo ?? t("compartilhar_resultado"))}
      </button>
      <span className="visualmente-oculto" role="status">
        {aviso === "copiado" ? t("copiado_aviso") : aviso === "falhou" ? t("nao_copiou") : ""}
      </span>
    </>
  );
}
