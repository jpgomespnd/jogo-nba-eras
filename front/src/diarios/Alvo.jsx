import { useEffect, useMemo, useRef, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { numero } from "../formato.js";
import { useTexto } from "../idioma.js";
import { avaliar, ESCOLHAS, NOTA_NA_MOSCA, totalDe } from "./alvo.js";
import BuscaJogador from "./BuscaJogador.jsx";

const iniciais = (nome) =>
  nome
    .split(" ")
    .map((parte) => parte[0])
    .slice(0, 2)
    .join("");

// A torre: o alvo fica a 85% da altura, e cada bloco, com os números à mostra, tem a altura da sua parte da soma.
const ALVO_NA_TORRE = 0.85;
const ALTURA_DA_TORRE = 420;
const MENOR_BLOCO = 56;

function Vaga({ n, jogador, valor, altura, proxima, aoTirar }) {
  const t = useTexto();
  if (!jogador) {
    return (
      <li className={`alvo-vaga vazia ${proxima ? "proxima" : ""}`}>
        <span className="alvo-numero">{n}</span>
        <span className="alvo-nome">{proxima ? t("alvo_vaga") : ""}</span>
      </li>
    );
  }
  const [id, nome] = jogador;
  return (
    <li className={`alvo-vaga bloco-${n}`} style={altura ? { height: `${altura}px` } : undefined}>
      <FotoDoJogador id={id} nome={nome} tamanho={36} iniciais={iniciais(nome)} />
      <span className="alvo-nome" translate="no">
        {nome}
      </span>
      <span className="placar-numero alvo-valor">{valor ?? "?"}</span>
      {aoTirar && (
        <button className="alvo-tirar" aria-label={t("alvo_tirar", { nome })} onClick={aoTirar}>
          ×
        </button>
      )}
    </li>
  );
}

// O jogo em si: o alvo, a busca, as cinco vagas e, depois de confirmar (fim), os números.
// escolhas: ids na ordem em que entraram; resultado: o que aparece no fim, abaixo do veredito.
export default function Alvo({ desafio, totais, jogadores, escolhas, fim, aoEscolher, aoConfirmar, resultado }) {
  const t = useTexto();
  const { estatistica, alvo, exemplo } = desafio;
  const porId = useMemo(() => new Map(jogadores.map((j) => [j[0], j])), [jogadores]);
  // Só aparece na busca quem tem a estatística registrada (tocos e roubos, por exemplo, só existem desde 1973-74).
  const disponiveis = useMemo(
    () => jogadores.filter(([id]) => totalDe(totais, estatistica, id) !== null),
    [jogadores, totais, estatistica],
  );
  const completo = escolhas.length === ESCOLHAS;
  // Para quem quiser: os números dos escolhidos antes de confirmar.
  const [verNumeros, setVerNumeros] = useState(false);
  const ver = (id) => numero(totalDe(totais, estatistica, id));
  const nota = fim ? avaliar(totais, desafio, escolhas) : null;
  const mostrando = fim || verNumeros;
  const soma = escolhas.reduce((total, id) => total + (totalDe(totais, estatistica, id) ?? 0), 0);
  const alturaDe = (id) =>
    Math.max(MENOR_BLOCO, (ALTURA_DA_TORRE * ALVO_NA_TORRE * (totalDe(totais, estatistica, id) ?? 0)) / alvo);
  const veredito = nota && (nota.nota >= NOTA_NA_MOSCA ? "alvo_na_mosca" : nota.acertou ? "quadra_cesta" : "quadra_errou");

  // Ao confirmar, a tela sobe até o resultado. Não vale ao reabrir um jogo já terminado.
  const painelDoFim = useRef(null);
  const jaTinhaAcabado = useRef(fim);
  useEffect(() => {
    if (fim && !jaTinhaAcabado.current) painelDoFim.current?.scrollIntoView({ block: "nearest" });
    jaTinhaAcabado.current = fim;
  }, [fim]);

  return (
    <>
      <section
        ref={painelDoFim}
        className={`painel alvo-painel ${nota ? `diario-resultado ${nota.acertou ? "acertou" : "errou"}` : ""}`}
        aria-live="polite"
      >
        <p className="diario-kicker">{t(`mm_estat_${estatistica}`)}</p>
        {nota ? (
          <>
            <p className="diario-veredito">
              {t(veredito)} <span className="placar-numero">{nota.nota}%</span>
            </p>
            <p>
              {t("cravar_fim", { soma: numero(nota.soma), meta: numero(alvo) })}{" "}
              {nota.soma !== alvo &&
                t(nota.soma > alvo ? "alvo_passou" : "alvo_faltou", { n: numero(Math.abs(nota.soma - alvo)) })}
            </p>
            {resultado}
          </>
        ) : (
          <>
            <p className="alvo-meta placar-numero">{numero(alvo)}</p>
            <p>{t("alvo_pedido")}</p>
          </>
        )}
      </section>
      {!fim && !completo && (
        <BuscaJogador
          jogadores={disponiveis}
          ignorar={escolhas}
          aoEscolher={(id) => aoEscolher([...escolhas, id])}
        />
      )}
      {!fim && (
        <button
          className="botao alvo-ver"
          aria-pressed={verNumeros}
          disabled={escolhas.length === 0}
          onClick={() => setVerNumeros(!verNumeros)}
        >
          {t(verNumeros ? "alvo_esconder" : "alvo_ver")}
        </button>
      )}
      <div className="alvo-area">
        <div className={`alvo-torre ${mostrando && soma > alvo ? "passou" : ""}`}>
          <p className="alvo-linha" style={{ bottom: `${ALTURA_DA_TORRE * ALVO_NA_TORRE}px` }}>
            <span>
              {t("quadra_alvo")} {numero(alvo)}
            </span>
          </p>
          <ol className="alvo-vagas">
            {Array.from({ length: ESCOLHAS }, (_, i) => {
              const id = escolhas[i];
              return (
                <Vaga
                  key={id ?? `vaga-${i}`}
                  n={i + 1}
                  jogador={porId.get(id)}
                  valor={id !== undefined && mostrando ? ver(id) : null}
                  altura={id !== undefined && mostrando ? alturaDe(id) : null}
                  proxima={i === escolhas.length && !fim}
                  aoTirar={fim ? undefined : () => aoEscolher(escolhas.filter((x) => x !== id))}
                />
              );
            })}
          </ol>
        </div>
        {mostrando && escolhas.length > 0 && (
          <div className="alvo-contas">
            <p className="alvo-conta escura">
              <span>{t("alvo_soma")}</span>
              <strong className="placar-numero">{numero(soma)}</strong>
            </p>
            <p className="alvo-conta">
              <span>{t(soma > alvo ? "alvo_sobram" : "alvo_faltam")}</span>
              <strong className="placar-numero">{numero(Math.abs(alvo - soma))}</strong>
            </p>
          </div>
        )}
      </div>
      {fim ? (
        <section className="painel alvo-exemplo">
          <h2>{t("alvo_exemplo")}</h2>
          <ul>
            {exemplo.map((id) => (
              <li key={id}>
                <span translate="no">{porId.get(id)?.[1]}</span>
                <span className="placar-numero">{ver(id)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <button className="botao botao-principal alvo-confirmar" disabled={!completo} onClick={aoConfirmar}>
          {completo ? t("alvo_confirmar") : t("quadra_escolhidos", { n: escolhas.length })}
        </button>
      )}
    </>
  );
}
