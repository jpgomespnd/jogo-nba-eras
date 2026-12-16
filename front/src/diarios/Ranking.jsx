import { useEffect, useRef } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useTexto } from "../idioma.js";
import { mostrar } from "./maiorMenor.js";
import { avaliar, situacao, TAMANHO } from "./ranking.js";

const MARCA = { certo: "✓", quase: "≈", errado: "✗" };
const ROTULO = { certo: "ranking_marca_certo", quase: "ranking_marca_quase", errado: "ranking_marca_errado" };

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
        {/* Posição por posição: quem você pôs ali (com a cor do acerto) e quem é de verdade (com o número). */}
        <table className="rank-comparacao">
          <thead>
            <tr>
              <th scope="col">
                <span className="visualmente-oculto">{t("ranking_posicao_coluna")}</span>
              </th>
              <th scope="col" className="titulo-secao">{t("ranking_seu")}</th>
              <th scope="col" className="titulo-secao">{t("ranking_certo")}</th>
            </tr>
          </thead>
          <tbody>
            {ordem.map((certo, i) => {
              const seu = lugares.indexOf(i);
              const como = situacao(avaliacao, seu);
              return (
                <tr key={i}>
                  <th scope="row" className="rank-posicao">
                    {t("ranking_posicao", { n: i + 1 })}
                  </th>
                  <td className={`rank-celula ${como}`}>
                    <Foto jogador={jogadores[seu]} tamanho={32} />
                    <span className="rank-nome">
                      <span translate="no">{jogadores[seu].nome}</span>
                      <small>
                        <span aria-hidden="true">{MARCA[como]}</span>{" "}
                        {como === "certo" ? (
                          t(ROTULO[como])
                        ) : (
                          <>
                            {/* No celular some o rótulo e fica só "o certo é 9º", para caber numa linha. */}
                            <span className="rank-rotulo">{`${t(ROTULO[como])} · `}</span>
                            {t("ranking_e_de_verdade", { n: t("ranking_posicao", { n: ordem.indexOf(seu) + 1 }) })}
                          </>
                        )}
                      </small>
                    </span>
                  </td>
                  <td className="rank-celula">
                    <Foto jogador={jogadores[certo]} tamanho={32} />
                    <span className="rank-nome">
                      <span translate="no">{jogadores[certo].nome}</span>
                      <small className="placar-numero">{mostrar(estatistica, jogadores[certo].valor)}</small>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
