import { useContext, useEffect, useState } from "react";
import { ContextoInicio } from "../navegacao.js";
import { ContextoVisual, VISUAIS } from "../visual.js";
import Logo from "./Logo.jsx";

// Topo, rodapé e avisos que se repetem nas três telas.

function SeletorVisual() {
  const { visual, setVisual } = useContext(ContextoVisual);
  return (
    <div className="seletor-visual" role="radiogroup" aria-label="Appearance">
      {VISUAIS.map(([valor, texto]) => (
        <button key={valor} role="radio" aria-checked={visual === valor} onClick={() => setVisual(valor)}>
          {texto}
        </button>
      ))}
    </div>
  );
}

export function Topo({ children }) {
  const irParaInicio = useContext(ContextoInicio);
  return (
    <header className="topo">
      <div className="marca">
        {/* Link de verdade: clique comum volta para a escolha sem recarregar; abrir em nova aba também funciona. */}
        <a
          className="logo-link"
          href="/"
          aria-label="What If Hoops, back to the start"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            irParaInicio();
          }}
        >
          <Logo />
        </a>
        <span className="ao-vivo">LIVE</span>
      </div>
      {children}
      <SeletorVisual />
    </header>
  );
}

export function Rodape({ children }) {
  return (
    <footer className="rodape">
      <p>{children}</p>
      <p className="rodape-marca">
        <span className="rodape-slogan">Any team. Any era. Best of 7.</span> <span translate="no">What If Hoops</span> is an unofficial project, not
        affiliated with the NBA.
      </p>
    </footer>
  );
}

// O servidor grátis dorme quando fica parado e leva até um minuto para acordar: depois de uns segundos
// carregando, o aviso explica a espera.
const ESPERA_PARA_EXPLICAR = 4000;

function Carregando({ children }) {
  const [demorando, setDemorando] = useState(false);
  useEffect(() => {
    const relogio = setTimeout(() => setDemorando(true), ESPERA_PARA_EXPLICAR);
    return () => clearTimeout(relogio);
  }, []);
  return (
    <div className="aviso carregando" role="status">
      {children}
      {demorando && (
        <p className="aviso-espera">Waking up the simulator. After a quiet spell this can take up to a minute.</p>
      )}
    </div>
  );
}

export function Aviso({ erro, aoTentar, children }) {
  if (erro) {
    return (
      <div className="aviso" role="alert">
        {import.meta.env.DEV ? (
          <p>
            The API didn't respond ({erro}). Make sure it is running with{" "}
            <code>.venv\Scripts\uvicorn --app-dir scripts api:app --reload</code> and try again.
          </p>
        ) : (
          <p>Couldn't reach the simulator ({erro}). Give it a moment and try again.</p>
        )}
        {aoTentar && (
          <button className="botao" onClick={aoTentar}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return <Carregando>{children}</Carregando>;
}
