import { useEffect, useRef, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarIndiceDoMaiorMenor, carregarMaiorMenor } from "../diarios/dados.js";
import {
  ACERTOS_PARA_VENCER,
  JOGO_MAIOR_MENOR as JOGO,
  mostrar,
  PAUSA_ENTRE_RODADAS,
  VAZIO_MAIOR_MENOR,
} from "../diarios/maiorMenor.js";
import Numeros from "../diarios/Numeros.jsx";
import BotaoIlimitado from "../diarios/BotaoIlimitado.jsx";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:maior-menor:regras";
const DURACAO_DA_CONTAGEM = 700;

const semMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// O número revelado sobe de 0 até o valor (como um placar), a não ser para quem prefere menos movimento.
export function Contando({ alvo, formatar }) {
  const [atual, setAtual] = useState(() => (semMovimento() ? alvo : 0));
  const quadro = useRef(null);
  useEffect(() => {
    if (semMovimento()) return;
    const inicio = performance.now();
    const passo = (agora) => {
      const p = Math.min((agora - inicio) / DURACAO_DA_CONTAGEM, 1);
      const suave = 1 - (1 - p) ** 3;
      setAtual(p === 1 ? alvo : alvo * suave);
      if (p < 1) quadro.current = requestAnimationFrame(passo);
    };
    quadro.current = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro.current);
  }, [alvo]);
  return formatar(atual);
}

// Acertos seguidos até a rodada k (inclusive).
function seguidas(respostas, k) {
  let n = 0;
  for (let i = k; i >= 0 && respostas[i]; i -= 1) n += 1;
  return n;
}

function jaViuAsRegras() {
  try {
    return localStorage.getItem(CHAVE_REGRAS_VISTAS) === "1";
  } catch {
    return false;
  }
}

function marcarRegrasVistas() {
  try {
    localStorage.setItem(CHAVE_REGRAS_VISTAS, "1");
  } catch {
    // Sem armazenamento: as regras abrem de novo na próxima visita.
  }
}

const quadrados = (respostas) => respostas.map((ok) => (ok ? "🟩" : "🟥")).join("");

export function Cartao({ jogador, rotulo, valor, estado }) {
  const [nome, ...resto] = jogador.nome.split(" ");
  return (
    <article className={`mm-cartao ${estado ?? ""}`}>
      <p className="mm-rotulo">{rotulo}</p>
      <FotoDoJogador
        id={jogador.id}
        nome={jogador.nome}
        tamanho={112}
        time={jogador.time}
        temporada={jogador.temporada}
        numero={jogador.camisa}
      />
      <p className="mm-nome" translate="no">
        <span>{nome}</span>
        <strong>{resto.join(" ") || nome}</strong>
      </p>
      <p className="mm-valor placar-numero">{valor}</p>
    </article>
  );
}

function Progresso({ respostas, atual }) {
  const t = useTexto();
  return (
    <ol className="mm-progresso" aria-label={t("mm_progresso", { n: respostas.length })}>
      {Array.from({ length: 10 }, (_, i) => (
        <li
          key={i}
          className={i < respostas.length ? (respostas[i] ? "certo" : "errado") : i === atual ? "atual" : ""}
        />
      ))}
    </ol>
  );
}

// A pergunta com os dois nomes e os botões grandes de Mais e Menos (o diário e o ilimitado usam os mesmos).
export function BotoesMaisMenos({ nome, valor, aoResponder }) {
  const t = useTexto();
  return (
    <>
      <p className="mm-pergunta">
        {t("mm_pergunta", { nome: <strong translate="no">{nome}</strong>, valor: <strong>{valor}</strong> })}
      </p>
      <div className="mm-botoes">
        <button className="botao mm-botao mm-mais" onClick={() => aoResponder(true)}>
          <span aria-hidden="true">▲</span> {t("mm_maior")}
        </button>
        <button className="botao mm-botao" onClick={() => aoResponder(false)}>
          <span aria-hidden="true">▼</span> {t("mm_menor")}
        </button>
      </div>
    </>
  );
}

// A sequência de acertos pega fogo: o número dentro de uma chama, que cresce e solta faíscas quanto mais longa a
// sequência (2 a 3: acesa; 4 a 6: quente; 7 ou mais: pegando fogo).
function FogoDosAcertos({ n }) {
  const t = useTexto();
  const calor = n >= 7 ? "pegando-fogo" : n >= 4 ? "quente" : "acesa";
  return (
    <span className={`mm-fogo ${calor}`} role="img" aria-label={t("mm_seguidas", { n })}>
      <svg viewBox="0 0 64 80" aria-hidden="true">
        <g className="mm-fogo-faiscas">
          <circle cx="12" cy="22" r="2.2" />
          <circle cx="53" cy="16" r="1.8" />
          <circle cx="47" cy="6" r="1.4" />
        </g>
        <path
          className="mm-fogo-fora"
          d="M32 3c4 11 20 19 20 41a20 20 0 0 1-40 0c0-11 6-17 9-25 3 6 5 9 8 10 1-9-1-17 3-26z"
        />
        <path
          className="mm-fogo-meio"
          d="M32 22c3 8 14 13 14 27a14 14 0 0 1-28 0c0-7 4-11 6-16 2 4 3 6 6 7 0-6 0-11 2-18z"
        />
        <path className="mm-fogo-miolo" d="M32 40c2 5 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 4-9 1 2 2 3 3 3 0-3 0-6 1-9z" />
        <text x="32" y="64">
          {n}
        </text>
      </svg>
    </span>
  );
}

export default function MaiorMenor() {
  const t = useTexto();
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  const [dia, setDia] = useState(undefined);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [regras, setRegras] = useState(() => !jaViuAsRegras());
  // Rodada que acabou de ser respondida e ainda está com o número revelado na tela.
  const [revelada, setRevelada] = useState(null);
  // true enquanto a rodada revelada é a que acabou de ser jogada (avança sozinha); false ao rever as rodadas.
  const [automatico, setAutomatico] = useState(false);

  useEffect(() => {
    if (revelada === null || !automatico) return;
    const proxima = setTimeout(() => {
      setRevelada(null);
      setAutomatico(false);
    }, PAUSA_ENTRE_RODADAS);
    return () => clearTimeout(proxima);
  }, [revelada, automatico]);

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    carregarIndiceDoMaiorMenor()
      .then(setIndice)
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarMaiorMenor(n)
      .then((d) => ativo && setDia(d))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [n, tentativa]);

  const estado = (n && progresso[n]) || VAZIO_MAIOR_MENOR;
  const acertos = estado.respostas.filter(Boolean).length;

  function responder(maior) {
    const k = estado.respostas.length;
    const { a, b } = dia.rodadas[k];
    const respostas = [...estado.respostas, maior ? b > a : b < a];
    const terminou = respostas.length === dia.rodadas.length;
    const certos = respostas.filter(Boolean).length;
    const novo = { ...progresso, [n]: { respostas, terminou, acertou: terminou && certos >= ACERTOS_PARA_VENCER } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
    setRevelada(k);
    setAutomatico(true);
  }

  function fecharRegras() {
    marcarRegrasVistas();
    setRegras(false);
  }

  const regrasDoJogo = (
    <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
      <ul className="regras-lista">
        <li>{t("mm_regra_1")}</li>
        <li>{t("mm_regra_2")}</li>
        <li>{t("mm_regra_3")}</li>
        <li>{t("mm_regra_4")}</li>
      </ul>
    </Regras>
  );

  let corpo;
  if (dia === undefined) {
    corpo = (
      <Aviso erro={erro} aoTentar={() => setTentativa((x) => x + 1)}>
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (dia === null) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    // A rodada na tela: a revelada (até clicar em "Próxima") ou a próxima sem resposta.
    const k = revelada ?? Math.min(estado.respostas.length, dia.rodadas.length - 1);
    const rodada = dia.rodadas[k];
    const respondida = k < estado.respostas.length;
    const acertouAqui = estado.respostas[k];
    const mostrarFim = estado.terminou && revelada === null;
    const emSequencia = seguidas(estado.respostas, respondida ? k : k - 1);
    const formatar = (v) => mostrar(rodada.estatistica, rodada.estatistica.match(/_pj|_pct/) ? v : Math.round(v));
    const texto = `${t("mm_titulo")} #${n} · ${acertos}/10\n${quadrados(estado.respostas)}`;
    corpo = (
      <>
        <div className="mm-topo">
          <p className="mm-rodada">{t("mm_rodada", { n: k + 1 })}</p>
          <p className="mm-placar">{t("mm_acertos", { n: acertos })}</p>
          {emSequencia >= 2 && !mostrarFim && <FogoDosAcertos key={emSequencia} n={emSequencia} />}
        </div>
        <Progresso respostas={estado.respostas} atual={mostrarFim ? null : k} />
        {mostrarFim ? (
          <section className={`painel diario-resultado ${estado.acertou ? "acertou" : "errou"}`} aria-live="polite">
            <p className="diario-veredito">{t("mm_fim", { n: acertos })}</p>
            <p className="diario-quadradinhos" aria-hidden="true">
              {quadrados(estado.respostas)}
            </p>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
              <button className="botao" onClick={() => setRevelada(0)}>
                {t("mm_rever")}
              </button>
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="mm_dias_vencidos" />
            <Contagem />
          </section>
        ) : (
          <section className="mm-mesa" aria-live="polite">
            <Cartao jogador={dia.jogadores[k]} rotulo={t("mm_referencia")} valor={mostrar(rodada.estatistica, rodada.a)} />
            <div className="mm-meio">
              <p className="mm-rotulo">{t("mm_estatistica")}</p>
              <h2 className="mm-estatistica">{t(`mm_estat_${rodada.estatistica}`)}</h2>
              {respondida ? (
                <>
                  <p className={`mm-veredito ${acertouAqui ? "certo" : "errado"}`}>
                    {t(acertouAqui ? "mm_acertou" : "mm_errou")}
                  </p>
                  <p className="mm-foi">{t(rodada.b > rodada.a ? "mm_foi_maior" : "mm_foi_menor")}</p>
                  {!automatico && (
                    <button
                      className="botao botao-principal"
                      onClick={() => setRevelada(k + 1 < estado.respostas.length ? k + 1 : null)}
                    >
                      {t(k + 1 >= estado.respostas.length ? "mm_ver_resultado" : "mm_proxima")}
                    </button>
                  )}
                </>
              ) : (
                <BotoesMaisMenos
                  nome={dia.jogadores[k + 1].nome}
                  valor={mostrar(rodada.estatistica, rodada.a)}
                  aoResponder={responder}
                />
              )}
            </div>
            <Cartao
              jogador={dia.jogadores[k + 1]}
              rotulo={t("mm_palpite")}
              valor={
                respondida ? (
                  automatico ? (
                    <Contando key={k} alvo={rodada.b} formatar={formatar} />
                  ) : (
                    mostrar(rodada.estatistica, rodada.b)
                  )
                ) : (
                  "?"
                )
              }
              estado={respondida ? (acertouAqui ? "certo" : "errado") : "escondido"}
            />
          </section>
        )}
      </>
    );
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario maior-menor">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("mm_titulo")}</h1>
          </div>
          <div className="diario-cabeca-botoes">
            <BotaoIlimitado jogo="maior-menor" />
            <button className="botao botao-discreto" onClick={() => setRegras(true)}>
              {t("como_jogar")}
            </button>
          </div>
        </header>
        {corpo}
      </main>
      <Rodape>{t("rodape_mm")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}
