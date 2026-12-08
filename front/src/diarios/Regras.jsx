import { useEffect, useRef } from "react";
import { useTexto } from "../idioma.js";

// Pop-up "Como jogar": <dialog> nativo prende o foco, fecha com Esc e devolve o foco a quem o abriu.
export default function Regras({ aberto, aoFechar, titulo, children }) {
  const caixa = useRef(null);
  const t = useTexto();

  useEffect(() => {
    const dialogo = caixa.current;
    if (aberto && !dialogo.open) dialogo.showModal();
    if (!aberto && dialogo.open) dialogo.close();
  }, [aberto]);

  return (
    <dialog
      ref={caixa}
      className="dialogo dialogo-regras"
      aria-labelledby="titulo-regras"
      onClose={aoFechar}
      onClick={(e) => {
        // Clique no fundo escuro (fora da caixa) também fecha.
        if (e.target === caixa.current) caixa.current.close();
      }}
    >
      <h2 id="titulo-regras">{titulo}</h2>
      {children}
      <div className="acoes">
        <button className="botao botao-principal" onClick={() => caixa.current.close()}>
          {t("diario_entendi")}
        </button>
      </div>
    </dialog>
  );
}
