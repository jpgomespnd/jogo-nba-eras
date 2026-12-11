import { useEffect, useState } from "react";
import { useTexto } from "../idioma.js";

const ESPERA = 4000;

// Botão de ação sem volta (desistir, pular): o primeiro toque só pede confirmação; o segundo, em até 4 s, faz.
export default function BotaoConfirmar({ className = "botao botao-discreto", aoConfirmar, children }) {
  const t = useTexto();
  const [pedindo, setPedindo] = useState(false);

  useEffect(() => {
    if (!pedindo) return;
    const fim = setTimeout(() => setPedindo(false), ESPERA);
    return () => clearTimeout(fim);
  }, [pedindo]);

  return (
    <button
      type="button"
      className={`${className} ${pedindo ? "botao-confirmando" : ""}`}
      aria-live="polite"
      onClick={() => {
        if (!pedindo) return setPedindo(true);
        setPedindo(false);
        aoConfirmar();
      }}
    >
      {pedindo ? t("confirmar_de_novo") : children}
    </button>
  );
}
