import { useEffect, useRef, useState } from "react";
import { useTexto } from "../idioma.js";
import { ComemoracaoGameWinner, DURACAO_GAME_WINNER } from "./GameWinner.jsx";
import { Nome, Texto } from "./Nome.jsx";

const VELOCIDADES = [1, 2, 4, 8];
const QUARTO = 720;
const PRORROGACAO = 300;

// Relógio de jogo a partir do segundo corrido: quanto falta no período e qual é ele (no idioma de t).
function relogio(segundo, t) {
  const regulamentar = 4 * QUARTO;
  let fim, periodo;
  if (segundo <= regulamentar) {
    const quarto = Math.max(1, Math.ceil(segundo / QUARTO));
    fim = quarto * QUARTO;
    periodo = t("quarto", { n: quarto });
  } else {
    const extra = Math.ceil((segundo - regulamentar) / PRORROGACAO);
    fim = regulamentar + extra * PRORROGACAO;
    periodo = extra === 1 ? t("prorrogacao") : t("prorrogacoes", { n: extra });
  }
  const resto = Math.max(0, Math.floor(fim - segundo));
  return { periodo, tempo: `${Math.floor(resto / 60)}:${String(resto % 60).padStart(2, "0")}` };
}

function placarAntesDoFinal(jogo, t) {
  const lance = jogo.lances[jogo.inicio_do_final - 1] ?? { pts_a: 0, pts_b: 0, segundo: 0 };
  return { ...lance, ...relogio(lance.segundo, t) };
}

export function EscolhaDoFinal({ jogo, serie, aoAcompanhar, aoSimular }) {
  const caixa = useRef(null);
  const t = useTexto();
  const antes = placarAntesDoFinal(jogo, t);

  useEffect(() => {
    const dialogo = caixa.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  return (
    <dialog ref={caixa} className="dialogo" aria-labelledby="titulo-final" onCancel={(e) => e.preventDefault()}>
      <h2 id="titulo-final">{t("final_apertado", { n: jogo.numero })}</h2>
      <p className="dialogo-placar placar-numero">
        <Nome>{serie.time_a.sigla}</Nome> {antes.pts_a}–{antes.pts_b} <Nome>{serie.time_b.sigla}</Nome>
      </p>
      <p>
        {t("falta_no_periodo", { tempo: antes.tempo, periodo: antes.periodo })}
      </p>
      <div className="acoes">
        <button className="botao botao-principal" onClick={aoAcompanhar} autoFocus>
          {t("acompanhar")}
        </button>
        <button className="botao" onClick={aoSimular}>
          {t("simular_ate_o_fim")}
        </button>
      </div>
    </dialog>
  );
}

export default function FinalNarrado({ jogo, serie, aoTerminar }) {
  const t = useTexto();
  const lances = jogo.lances.slice(jogo.inicio_do_final);
  const ultimo = lances.at(-1).segundo;
  const [antes] = useState(() => placarAntesDoFinal(jogo, t));
  const [segundo, setSegundo] = useState(antes.segundo);
  const [velocidade, setVelocidade] = useState(1);
  // Cesta da vitória (se o jogo foi decidido no último minuto): "antes", "agora" (comemorando) ou "depois".
  const cesta = jogo.cesta_da_vitoria;
  const lanceDaCesta = cesta && jogo.lances[cesta.indice];
  const lado = lanceDaCesta?.time === serie.time_a.sigla ? "a" : "b";
  const segundoDaCesta = lanceDaCesta ? lanceDaCesta.segundo : Infinity;
  const [comemoracao, setComemoracao] = useState("antes");

  // Um segundo de jogo a cada 1000/velocidade ms; trocar a velocidade não perde o ponto da narração.
  // Na cesta da vitória o relógio para enquanto dura a comemoração.
  useEffect(() => {
    if (comemoracao === "agora") {
      const fimDaComemoracao = setTimeout(() => setComemoracao("depois"), DURACAO_GAME_WINNER);
      return () => clearTimeout(fimDaComemoracao);
    }
    if (segundo > ultimo) {
      const fim = setTimeout(aoTerminar, 1800 / velocidade);
      return () => clearTimeout(fim);
    }
    const passo = setTimeout(() => {
      setSegundo(segundo + 1);
      if (comemoracao === "antes" && segundo + 1 >= segundoDaCesta) setComemoracao("agora");
    }, 1000 / velocidade);
    return () => clearTimeout(passo);
  }, [segundo, velocidade, ultimo, aoTerminar, comemoracao, segundoDaCesta]);

  const vistos = lances.filter((l) => l.segundo <= segundo);
  const placar = vistos.at(-1) ?? antes;
  const { periodo, tempo } = relogio(Math.min(segundo, ultimo), t);
  const acabou = segundo > ultimo;
  const comemorando = comemoracao === "agora";
  const piscar = (l) => (comemorando && lado === l ? " piscando" : "");

  return (
    <article className="cartao-jogo final-narrado" aria-label={t("final_do_jogo", { n: jogo.numero })}>
      <div className="cartao-topo">
        <span>{t("jogo_ao_vivo", { n: jogo.numero })}</span>
        {jogo.decisivo && <span className="selo-decisivo">{t("jogo_decisivo")}</span>}
      </div>

      <div className="placar">
        <div className={`placar-lado lado-a${piscar("a")}`}>
          <span className="placar-sigla" translate="no">{serie.time_a.sigla}</span>
          <span className="placar-numero placar-grande">{placar.pts_a}</span>
        </div>
        <span className="relogio">
          <span className="placar-numero">{acabou ? t("final") : tempo}</span>
          <span>{periodo}</span>
        </span>
        <div className={`placar-lado lado-b${piscar("b")}`}>
          <span className="placar-numero placar-grande">{placar.pts_b}</span>
          <span className="placar-sigla" translate="no">{serie.time_b.sigla}</span>
        </div>
      </div>

      <div className="narracao-controles">
        <div className="velocidades" role="radiogroup" aria-label={t("velocidade")}>
          {VELOCIDADES.map((v) => (
            <button key={v} role="radio" aria-checked={velocidade === v} onClick={() => setVelocidade(v)}>
              {v}x
            </button>
          ))}
        </div>
        <button className="botao" onClick={aoTerminar}>
          {t("pular_fim_do_jogo")}
        </button>
      </div>

      <ol className="lances" aria-live="polite">
        {vistos
          .map((l, i) => (
            <li key={i} className={l.time === serie.time_a.sigla ? "lance-a" : "lance-b"}>
              <span className="lance-relogio placar-numero">{l.relogio}</span>
              <span className="lance-time" translate="no">{l.time}</span>
              <span>
                <Texto>{l.texto}</Texto>
              </span>
              {l.pontos > 0 && (
                <span className="lance-placar placar-numero">
                  {l.pts_a}-{l.pts_b}
                </span>
              )}
            </li>
          ))
          .reverse()}
      </ol>

      {comemorando && <ComemoracaoGameWinner cesta={cesta} lado={lado} />}
    </article>
  );
}
