import { useState } from "react";
import { Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import BotaoIlimitado from "./BotaoIlimitado.jsx";
import Regras from "./Regras.jsx";
import "./diarios.css";

const CHAVE_REGRAS_VISTAS = (jogo) => `jogo-nba-eras:diario:${jogo}:regras`;
const REGRAS = [1, 2, 3, 4, 5];

function jaViuAsRegras(jogo) {
  try {
    return localStorage.getItem(CHAVE_REGRAS_VISTAS(jogo)) === "1";
  } catch {
    return false;
  }
}

// Cabeçalho, regras (abertas na primeira visita) e rodapé de um jogo diário. n: o número do dia.
// Os textos são <jogo>_titulo e <jogo>_regra_1 a 5.
export default function MolduraDiario({ jogo, n, rodape, children }) {
  const t = useTexto();
  const [regras, setRegras] = useState(() => !jaViuAsRegras(jogo));

  function fecharRegras() {
    try {
      localStorage.setItem(CHAVE_REGRAS_VISTAS(jogo), "1");
    } catch {
      // Sem armazenamento: as regras abrem de novo na próxima visita.
    }
    setRegras(false);
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t(`${jogo}_titulo`)}</h1>
          </div>
          <div className="diario-cabeca-botoes">
            <BotaoIlimitado jogo={jogo} />
            <button className="botao botao-discreto" onClick={() => setRegras(true)}>
              {t("como_jogar")}
            </button>
          </div>
        </header>
        {children}
      </main>
      <Rodape>{rodape}</Rodape>
      <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
        <ul className="regras-lista">
          {REGRAS.map((r) => (
            <li key={r}>{t(`${jogo}_regra_${r}`)}</li>
          ))}
        </ul>
      </Regras>
    </div>
  );
}
