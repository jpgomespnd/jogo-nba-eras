import { useContext } from "react";
import { useTexto } from "../idioma.js";
import { ContextoNavegar } from "../navegacao.js";

// Abre o modo ilimitado de um jogo diário.
export default function BotaoIlimitado({ jogo }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  return (
    <button className="botao" onClick={() => irPara(`${jogo}-ilimitado`)}>
      <span aria-hidden="true">∞</span> {t("ilimitado_jogar")}
    </button>
  );
}
