import { useContext, useState } from "react";
import { Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { ContextoNavegar } from "../navegacao.js";
import Regras from "./Regras.jsx";
import "./diarios.css";

// Cabeçalho, regras e rodapé das telas do modo ilimitado.
export default function MolduraIlimitado({ jogo, titulo, rodape, regras, classe = "", children }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  const [aberto, setAberto] = useState(false);
  return (
    <div className="tela">
      <Topo />
      <main className={`conteudo diario ${classe}`}>
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">
              <span aria-hidden="true">∞</span> {t("ilimitado")}
            </p>
            <h1 className="chamada-titulo diario-titulo">{titulo}</h1>
          </div>
          <div className="diario-cabeca-botoes">
            <button className="botao" onClick={() => irPara(jogo)}>
              {t("ilimitado_voltar")}
            </button>
            <button className="botao botao-discreto" onClick={() => setAberto(true)}>
              {t("como_jogar")}
            </button>
          </div>
        </header>
        {children}
      </main>
      <Rodape>{rodape}</Rodape>
      <Regras aberto={aberto} aoFechar={() => setAberto(false)} titulo={t("como_jogar")}>
        <ul className="regras-lista">
          {regras.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Regras>
    </div>
  );
}

export function PlacarIlimitado({ itens }) {
  const t = useTexto();
  return (
    <dl className="ilimitado-placar">
      {itens.map(([chave, valor]) => (
        <div key={chave}>
          <dt>{t(chave)}</dt>
          <dd className="placar-numero">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
