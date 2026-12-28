import { useEffect, useRef, useState } from "react";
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

// Antes de começar: Clássico (colocou, fica) ou Livre (dá para mudar até confirmar).
function EscolhaDoModo({ aoEscolher }) {
  const t = useTexto();
  return (
    <fieldset className="painel rank-modos">
      <legend className="diario-kicker">{t("ranking_modo_titulo")}</legend>
      {["classico", "livre"].map((modo) => (
        <button key={modo} type="button" className="botao rank-modo" onClick={() => aoEscolher(modo)}>
          <strong>{t(`ranking_modo_${modo}`)}</strong>
          <span>{t(`ranking_modo_${modo}_desc`)}</span>
        </button>
      ))}
    </fieldset>
  );
}

// O jogo: o jogador da vez em cima e as 10 posições embaixo. lugares[k]: a posição dada ao jogador k.
// modo: null (ainda não escolheu), "classico" ou "livre". terminou: no Clássico, ao colocar o 10º; no Livre, ao
// confirmar. resultado: o que aparece no fim (botões e números), abaixo do veredito.
export default function Ranking({ desafio, lugares, modo, terminou, aoEscolherModo, aoColocar, aoConfirmar, resultado }) {
  const t = useTexto();
  const { estatistica, jogadores } = desafio;
  const fim = terminou;
  const daVez = lugares.length < TAMANHO ? jogadores[lugares.length] : null;
  const livre = modo === "livre";
  // No Livre: o jogador já colocado que vai mudar de lugar (índice em jogadores), à espera da posição nova.
  const [movendo, setMovendo] = useState(null);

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

  if (!modo) return <EscolhaDoModo aoEscolher={aoEscolherModo} />;

  // Livre: leva quem está sendo movido para a posição i; se ela já tem alguém, os dois trocam de lugar.
  function mover(i) {
    const novos = [...lugares];
    const ocupante = novos.indexOf(i);
    if (ocupante >= 0) novos[ocupante] = novos[movendo];
    novos[movendo] = i;
    setMovendo(null);
    aoColocar(novos);
  }

  return (
    <>
      {daVez ? (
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
      ) : (
        <section className="rank-da-vez" aria-live="polite">
          <div>
            <p className="diario-kicker">{t(`mm_estat_${estatistica}`)}</p>
            <p>{t("ranking_conferir")}</p>
          </div>
          <button className="botao botao-principal rank-confirmar" onClick={aoConfirmar}>
            {t("ranking_confirmar")}
          </button>
        </section>
      )}
      {livre && <p className="rank-ajuda">{t(movendo === null ? "ranking_livre_ajuda" : "ranking_livre_escolha")}</p>}
      <ol className="rank-lista">
        {Array.from({ length: TAMANHO }, (_, i) => {
          const k = lugares.indexOf(i);
          const jogador = jogadores[k];
          const posicao = t("ranking_posicao", { n: i + 1 });
          if (jogador && !livre) {
            return (
              <li key={i} className="rank-linha" style={{ "--degrau": i }}>
                <span className="rank-posicao">{posicao}</span>
                <Foto jogador={jogador} tamanho={40} />
                <span className="rank-nome" translate="no">
                  {jogador.nome}
                </span>
              </li>
            );
          }
          if (jogador) {
            // Livre: tocar escolhe quem vai mudar de lugar; com alguém escolhido, tocar aqui troca os dois.
            const escolhido = movendo === k;
            return (
              <li key={i} style={{ "--degrau": i }}>
                <button
                  className={`rank-linha movel ${escolhido ? "escolhido" : ""}`}
                  aria-pressed={escolhido}
                  aria-label={
                    movendo === null || escolhido
                      ? t("ranking_mover", { nome: jogador.nome })
                      : t("ranking_colocar", { nome: jogadores[movendo].nome, posicao })
                  }
                  onClick={() => (movendo === null ? setMovendo(k) : escolhido ? setMovendo(null) : mover(i))}
                >
                  <span className="rank-posicao">{posicao}</span>
                  <Foto jogador={jogador} tamanho={40} />
                  <span className="rank-nome" translate="no">
                    {jogador.nome}
                  </span>
                  <span aria-hidden="true" className="rank-alca">
                    ⇅
                  </span>
                </button>
              </li>
            );
          }
          const quem = movendo === null ? daVez : jogadores[movendo];
          return (
            <li key={i} style={{ "--degrau": i }}>
              <button
                className="rank-linha vazia"
                aria-label={t("ranking_colocar", { nome: quem.nome, posicao })}
                onClick={() => (movendo === null ? aoColocar([...lugares, i]) : mover(i))}
              >
                <span className="rank-posicao">{posicao}</span>
                <span className="rank-vazia-texto">
                  {i === 0 ? t("ranking_mais") : i === TAMANHO - 1 ? t("ranking_menos") : ""}
                </span>
                <span className="rank-por-aqui" aria-hidden="true">
                  {t("ranking_por_aqui", { nome: quem.nome })}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
