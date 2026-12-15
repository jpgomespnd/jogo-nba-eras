import { useEffect, useRef } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useTexto } from "../idioma.js";
import { mostrar } from "./maiorMenor.js";
import { avaliar, situacao, TAMANHO } from "./ranking.js";

const MARCA = { certo: "✓", quase: "≈", errado: "✗" };

function Foto({ jogador, tamanho }) {
  return (
    <FotoDoJogador
      id={jogador.id}
      nome={jogador.nome}
      tamanho={tamanho}
      time={jogador.time}
      temporada={jogador.temporada}
      numero={jogador.camisa}
    />
  );
}

// O jogo: o jogador da vez em cima e as 10 posições embaixo. lugares[k]: a posição dada ao jogador k.
// resultado: o que aparece no fim (botões e números), abaixo do veredito.
export default function Ranking({ desafio, lugares, aoColocar, resultado }) {
  const t = useTexto();
  const { estatistica, jogadores } = desafio;
  const fim = lugares.length === TAMANHO;
  const daVez = fim ? null : jogadores[lugares.length];

  // Ao colocar o último, a tela sobe até o resultado. Não vale ao reabrir um jogo já terminado.
  const painel = useRef(null);
  const jaTinhaAcabado = useRef(fim);
  useEffect(() => {
    if (fim && !jaTinhaAcabado.current) painel.current?.scrollIntoView({ block: "nearest" });
    jaTinhaAcabado.current = fim;
  }, [fim]);

  if (fim) {
    const avaliacao = avaliar(desafio, lugares);
    const { ordem, pontos, acertou } = avaliacao;
    const veredito = pontos === TAMANHO ? "ranking_perfeito" : acertou ? "ranking_vitoria" : "nao_foi_dessa_vez";
    return (
      <>
        <section
          ref={painel}
          className={`painel diario-resultado ${acertou ? "acertou" : "errou"}`}
          aria-live="polite"
        >
          <p className="diario-kicker">{t(`mm_estat_${estatistica}`)}</p>
          <p className="diario-veredito">
            {t(veredito)} <span className="placar-numero">{`${pontos}/${TAMANHO}`}</span>
          </p>
          {resultado}
        </section>
        <h2 className="titulo-secao">{t("ranking_certo")}</h2>
        <ol className="rank-lista">
          {ordem.map((k, i) => (
            <li key={jogadores[k].id} className={`rank-linha ${situacao(avaliacao, k)}`}>
              <span className="rank-posicao">{t("ranking_posicao", { n: i + 1 })}</span>
              <Foto jogador={jogadores[k]} tamanho={40} />
              <span className="rank-nome">
                <span translate="no">{jogadores[k].nome}</span>
                <small>
                  <span aria-hidden="true">{MARCA[situacao(avaliacao, k)]}</span>{" "}
                  {t("ranking_voce", { n: t("ranking_posicao", { n: lugares[k] + 1 }) })}
                </small>
              </span>
              <span className="placar-numero rank-valor">{mostrar(estatistica, jogadores[k].valor)}</span>
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <>
      <section className="rank-da-vez" aria-live="polite">
        <Foto key={daVez.id} jogador={daVez} tamanho={72} />
        <div>
          <p className="diario-kicker">{t(`mm_estat_${estatistica}`)}</p>
          <p className="rank-nome-da-vez" translate="no">
            {daVez.nome}
          </p>
          <p>{t("ranking_jogador", { n: lugares.length + 1 })}</p>
        </div>
      </section>
      <ol className="rank-lista">
        {Array.from({ length: TAMANHO }, (_, i) => {
          const jogador = jogadores[lugares.indexOf(i)];
          const posicao = t("ranking_posicao", { n: i + 1 });
          if (jogador) {
            return (
              <li key={i} className="rank-linha">
                <span className="rank-posicao">{posicao}</span>
                <Foto jogador={jogador} tamanho={40} />
                <span className="rank-nome" translate="no">
                  {jogador.nome}
                </span>
              </li>
            );
          }
          return (
            <li key={i}>
              <button
                className="rank-linha vazia"
                aria-label={t("ranking_colocar", { nome: daVez.nome, posicao })}
                onClick={() => aoColocar([...lugares, i])}
              >
                <span className="rank-posicao">{posicao}</span>
                <span>{i === 0 ? t("ranking_mais") : i === TAMANHO - 1 ? t("ranking_menos") : ""}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
