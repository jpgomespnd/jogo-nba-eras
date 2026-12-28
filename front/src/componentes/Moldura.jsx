import { useContext, useEffect, useState } from "react";
import { ContextoInicio, ContextoNavegar, ContextoTela } from "../navegacao.js";
import { ContextoIdioma, IDIOMAS, useTexto } from "../idioma.js";
import { ContextoVisual, VISUAIS } from "../visual.js";
import Logo from "./Logo.jsx";
import { JOGO_ALVO } from "../diarios/alvo.js";
import { JOGO_CONECTAR } from "../diarios/conectar.js";
import { JOGO_DEEP_CUT } from "../diarios/deepCut.js";
import { JOGO_CONEXOES } from "../diarios/conexoes.js";
import { JOGOS_DA_QUADRA } from "../diarios/quadra.js";
import { JOGO_RANKING } from "../diarios/ranking.js";

// Topo, rodapé e avisos que se repetem nas três telas.

function SeletorVisual() {
  const { visual, setVisual } = useContext(ContextoVisual);
  const t = useTexto();
  return (
    <div className="seletor-visual" role="radiogroup" aria-label={t("aparencia")}>
      {VISUAIS.map((valor) => (
        <button key={valor} role="radio" aria-checked={visual === valor} onClick={() => setVisual(valor)}>
          {t(`visual_${valor}`)}
        </button>
      ))}
    </div>
  );
}

// EN | PT: troca todos os textos do site, inclusive a narração e as manchetes que vêm da API.
function SeletorIdioma() {
  const { idioma, setIdioma } = useContext(ContextoIdioma);
  const t = useTexto();
  return (
    <div className="seletor-visual seletor-idioma" role="radiogroup" aria-label={t("idioma")}>
      {IDIOMAS.map(([valor, sigla]) => (
        <button key={valor} role="radio" aria-checked={idioma === valor} lang={valor} onClick={() => setIdioma(valor)}>
          {sigla}
        </button>
      ))}
    </div>
  );
}

// Simulador | Jogos diários: as duas seções do site. O simulador volta para a escolha dos times.
function Abas() {
  const irPara = useContext(ContextoNavegar);
  const tela = useContext(ContextoTela);
  const t = useTexto();
  const jogos = [
    "diarios",
    "quem-fez",
    "confronto",
    "top100",
    "carreira",
    "maior-menor",
    ...JOGOS_DA_QUADRA,
    JOGO_ALVO,
    JOGO_RANKING,
    JOGO_CONEXOES,
    JOGO_CONECTAR,
    JOGO_DEEP_CUT,
  ];
  const nosDiarios = jogos.includes(tela.replace("-ilimitado", ""));
  return (
    <nav className="abas" aria-label={t("secoes")}>
      <button aria-current={nosDiarios ? undefined : "page"} onClick={() => irPara("escolha")}>
        {t("aba_simulador")}
      </button>
      <button aria-current={nosDiarios ? "page" : undefined} onClick={() => irPara("diarios")}>
        {t("aba_diarios")}
      </button>
    </nav>
  );
}

export function Topo({ children }) {
  const irParaInicio = useContext(ContextoInicio);
  const t = useTexto();
  return (
    <header className="topo">
      <div className="marca">
        {/* Link de verdade: clique comum volta para a escolha sem recarregar; abrir em nova aba também funciona. */}
        <a
          className="logo-link"
          href="/"
          aria-label={t("voltar_ao_inicio")}
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            irParaInicio();
          }}
        >
          <Logo />
        </a>
        <span className="ao-vivo">{t("ao_vivo")}</span>
      </div>
      <Abas />
      {children}
      <SeletorIdioma />
      <SeletorVisual />
    </header>
  );
}

export function Rodape({ children }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  return (
    <footer className="rodape">
      <p>{children}</p>
      <p className="rodape-marca">
        <span className="rodape-slogan">{t("slogan")}</span> <span translate="no">What If Hoops</span> {t("nao_oficial")}
      </p>
      <nav className="rodape-legal" aria-label={t("legal_rotulo")}>
        <button type="button" onClick={() => irPara("termos")}>
          {t("termos")}
        </button>
        <button type="button" onClick={() => irPara("privacidade")}>
          {t("privacidade")}
        </button>
      </nav>
    </footer>
  );
}

// O servidor grátis dorme quando fica parado e leva até um minuto para acordar: depois de uns segundos
// carregando, o aviso explica a espera.
const ESPERA_PARA_EXPLICAR = 4000;

function Carregando({ children }) {
  const [demorando, setDemorando] = useState(false);
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  useEffect(() => {
    const relogio = setTimeout(() => setDemorando(true), ESPERA_PARA_EXPLICAR);
    return () => clearTimeout(relogio);
  }, []);
  return (
    <div className="aviso carregando" role="status">
      {children}
      {demorando && (
        <>
          <p className="aviso-espera">{t("acordando")}</p>
          <p className="aviso-espera">
            {t("acordando_diarios")}{" "}
            <button type="button" className="botao botao-discreto" onClick={() => irPara("diarios")}>
              {t("ver_diarios")}
            </button>
          </p>
        </>
      )}
    </div>
  );
}

export function Aviso({ erro, aoTentar, children }) {
  const t = useTexto();
  if (erro) {
    return (
      <div className="aviso" role="alert">
        {import.meta.env.DEV ? (
          <p>{t("api_local", { erro, comando: <code>.venv\Scripts\uvicorn --app-dir scripts api:app --reload</code> })}</p>
        ) : (
          <p>{t("sem_resposta", { erro })}</p>
        )}
        {aoTentar && (
          <button className="botao" onClick={aoTentar}>
            {t("tentar_de_novo")}
          </button>
        )}
      </div>
    );
  }
  return <Carregando>{children}</Carregando>;
}
