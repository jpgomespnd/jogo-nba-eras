import { useEffect, useState } from "react";
import { useTexto } from "../idioma.js";
import { msAteMeiaNoite, relogio } from "./base.js";

// "Próximo desafio em 05:12:33", contando a cada segundo.
export default function Contagem() {
  const t = useTexto();
  const [falta, setFalta] = useState(msAteMeiaNoite);
  useEffect(() => {
    const tique = setInterval(() => setFalta(msAteMeiaNoite()), 1000);
    return () => clearInterval(tique);
  }, []);
  return (
    <p className="diario-contagem">
      {t("diario_proximo_em")} <time className="placar-numero">{relogio(falta)}</time>
    </p>
  );
}
