import { useEffect, useRef } from "react";
import { useIdioma, useTexto } from "../idioma.js";
import { Nome } from "./Nome.jsx";

const COLUNAS = ["MIN", "PTS", "REB", "AST", "ROB", "TOC", "ERR", "FAL", "ARR", "3P", "LL"];
// As chaves vêm da API em português e já são as siglas do box score em português; em inglês, troca as que mudam.
const SIGLAS_EN = { ROB: "STL", TOC: "BLK", ERR: "TOV", FAL: "PF", ARR: "FG", "3P": "3PT", LL: "FT" };
const NOMES_DAS_COLUNAS_PT = {
  MIN: "Minutos",
  PTS: "Pontos",
  REB: "Rebotes",
  AST: "Assistências",
  ROB: "Roubos de bola",
  TOC: "Tocos",
  ERR: "Erros (desperdícios)",
  FAL: "Faltas",
  ARR: "Arremessos de quadra",
  "3P": "Bolas de 3",
  LL: "Lances livres",
};
const NOMES_DAS_COLUNAS_EN = {
  MIN: "Minutes",
  PTS: "Points",
  REB: "Rebounds",
  AST: "Assists",
  ROB: "Steals",
  TOC: "Blocks",
  ERR: "Turnovers",
  FAL: "Personal fouls",
  ARR: "Field goals",
  "3P": "3-pointers",
  LL: "Free throws",
};

function Tabela({ time, linhas, lado }) {
  const t = useTexto();
  const pt = useIdioma() === "pt";
  return (
    <div className="box-tabela">
      <table>
        <caption className={`faixa-${lado}`}>
          <Nome>{time.nome}</Nome> {time.temporada}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("jogador")}</th>
            {COLUNAS.map((c) => (
              <th key={c} scope="col" title={(pt ? NOMES_DAS_COLUNAS_PT : NOMES_DAS_COLUNAS_EN)[c]}>
                {pt ? c : SIGLAS_EN[c] ?? c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.Jogador}>
              <th scope="row">
                <Nome>{l.Jogador}</Nome>
                {l.eliminado && <span className="etiqueta-falta">{t("eliminado")}</span>}
              </th>
              {COLUNAS.map((c) => (
                <td key={c}>{l[c]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Pop-up do box score: <dialog> nativo prende o foco, fecha com Esc e devolve o foco ao botão que o abriu.
export default function BoxScore({ jogo, serie, aoFechar }) {
  const caixa = useRef(null);

  // Sem close() na limpeza: ele dispararia onClose e fecharia o pop-up na remontagem do StrictMode.
  useEffect(() => {
    if (!caixa.current.open) caixa.current.showModal();
  }, []);

  const { time_a: a, time_b: b } = serie;
  const t = useTexto();
  return (
    <dialog
      ref={caixa}
      className="dialogo dialogo-box"
      aria-labelledby="titulo-box"
      onClose={aoFechar}
      onClick={(e) => e.target === caixa.current && aoFechar()}
    >
      <div className="dialogo-cabeca">
        <h2 id="titulo-box">
          {t("titulo_box", { n: jogo.numero, placar: <><Nome>{a.sigla}</Nome> {jogo.pts_a}–{jogo.pts_b} <Nome>{b.sigla}</Nome></> })}
        </h2>
        <button className="botao botao-discreto" onClick={aoFechar} autoFocus>
          {t("fechar")}
        </button>
      </div>
      <Tabela time={a} linhas={jogo.box_a} lado="a" />
      <Tabela time={b} linhas={jogo.box_b} lado="b" />
    </dialog>
  );
}
