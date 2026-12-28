import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useTexto } from "../idioma.js";
import BuscaJogador from "./BuscaJogador.jsx";
import LuzesDeErro from "./LuzesDeErro.jsx";
import { ERROS_MAXIMOS, iconeDe, ondeJogaram, situacao } from "./conectar.js";

const VEREDITOS = ["conectar_perfeito", "conectar_quase", "conectar_conectou"];

const iniciais = (nome) =>
  nome
    .split(" ")
    .map((parte) => parte[0])
    .slice(0, 2)
    .join("");

// Os jogadores vão em zigue-zague pela quadra (lado "e" ou "d"); o primeiro é o começo e o último, a cesta.
function Jogador({ id, nome, ponta, lado = "e", aoTirar }) {
  const t = useTexto();
  return (
    <li className={`elo lado-${lado} ${ponta ? `ponta ${ponta}` : ""}`}>
      <FotoDoJogador id={id} nome={nome} tamanho={ponta ? 52 : 44} iniciais={iniciais(nome)} />
      <span className="elo-nome" translate="no">
        {ponta && <small>{t(ponta === "comeco" ? "conectar_comeco" : "conectar_cesta")}</small>}
        {nome}
      </span>
      {aoTirar && (
        <button className="alvo-tirar" aria-label={t("alvo_tirar", { nome })} onClick={aoTirar}>
          ×
        </button>
      )}
    </li>
  );
}

// O que liga um jogador ao seguinte: onde jogaram juntos.
function Ligacao({ texto }) {
  return (
    <li className="elo-ligacao">
      <span translate="no">{texto}</span>
    </li>
  );
}

// O jogo: a ponta de cima, a corrente, a busca e a ponta de baixo.
// desafio: { de, para, exemplo }; corrente: ids já ligados; errados: [[jogador, palpite]].
// resultado: o que aparece no fim (botões e números), abaixo do veredito.
export default function Conectar({ desafio, companheiros, jogadores, corrente, errados, aoMudar, resultado }) {
  const t = useTexto();
  const { de, para, exemplo } = desafio;
  const [aviso, setAviso] = useState(null);
  const porId = useMemo(() => new Map(jogadores.map((j) => [j[0], j])), [jogadores]);
  const disponiveis = useMemo(() => jogadores.filter(([id]) => companheiros.tem(id)), [jogadores, companheiros]);
  const { ultimo, acertou, terminou, aMais } = situacao(companheiros, desafio, corrente, errados);
  const nome = (id) => porId.get(id)?.[1] ?? "";
  const ligacao = (a, b) => ondeJogaram(companheiros.juntos(a, b));
  const ignorar = useMemo(() => [de, para, ...corrente], [de, para, corrente]);

  // Ao terminar, a tela sobe até o resultado. Não vale ao reabrir um jogo já terminado.
  const painel = useRef(null);
  const jaTinhaAcabado = useRef(terminou);
  useEffect(() => {
    if (terminou && !jaTinhaAcabado.current) painel.current?.scrollIntoView({ block: "nearest" });
    jaTinhaAcabado.current = terminou;
  }, [terminou]);

  function escolher(id) {
    if (errados.some(([a, b]) => a === ultimo && b === id)) {
      setAviso(t("conectar_repetido"));
      return;
    }
    if (companheiros.juntos(ultimo, id).length) {
      setAviso(null);
      aoMudar({ corrente: [...corrente, id], errados });
    } else {
      setAviso(t("conectar_errou", { a: nome(ultimo), b: nome(id) }));
      aoMudar({ corrente, errados: [...errados, [ultimo, id]] });
    }
  }

  function voltar() {
    setAviso(null);
    aoMudar({ corrente: corrente.slice(0, -1), errados });
  }

  // Os jogadores em fila, com o que liga cada um ao seguinte.
  const emFila = (ids) =>
    ids.map((id, i) => (
      <Fragment key={id}>
        <Jogador
          id={id}
          nome={nome(id)}
          ponta={id === de ? "comeco" : id === para ? "cesta" : null}
          lado={i % 2 ? "d" : "e"}
        />
        {i < ids.length - 1 && <Ligacao texto={ligacao(id, ids[i + 1])} />}
      </Fragment>
    ));

  if (terminou) {
    const ultimoErro = errados.at(-1);
    return (
      <>
        <section ref={painel} className={`painel diario-resultado ${acertou ? "acertou" : "errou"}`} aria-live="polite">
          <p className="diario-veredito">
            {acertou ? `${t(VEREDITOS[Math.min(aMais, 2)])} ${iconeDe(aMais)}` : t("nao_foi_dessa_vez")}
          </p>
          <p>
            {acertou
              ? t("conectar_fim", { n: corrente.length, minimo: exemplo.length })
              : t("conectar_errou", { a: nome(ultimoErro[0]), b: nome(ultimoErro[1]) })}
          </p>
          {resultado}
        </section>
        {acertou && (
          <>
            <h2 className="titulo-secao">{t("conectar_seu")}</h2>
            <ol className="elos">{emFila([de, ...corrente, para])}</ol>
          </>
        )}
        {(!acertou || aMais > 0) && (
          <>
            <h2 className="titulo-secao">{t("conectar_curto")}</h2>
            <ol className="elos">{emFila([de, ...exemplo, para])}</ol>
          </>
        )}
      </>
    );
  }

  const vidas = ERROS_MAXIMOS - errados.length;
  return (
    <ol className="elos">
      <Jogador id={de} nome={nome(de)} ponta="comeco" />
      {corrente.map((id, i) => (
        <Fragment key={id}>
          <Ligacao texto={ligacao(corrente[i - 1] ?? de, id)} />
          <Jogador
            id={id}
            nome={nome(id)}
            lado={i % 2 ? "e" : "d"}
            aoTirar={i === corrente.length - 1 ? voltar : undefined}
          />
        </Fragment>
      ))}
      <li className="elo-busca">
        <p className="elo-pergunta">
          <span>{t("conectar_pergunta", { nome: nome(ultimo) })}</span>
          <LuzesDeErro
            className="elo-vidas"
            erros={errados.length}
            total={ERROS_MAXIMOS}
            rotulo={t("conexoes_chances", { n: vidas })}
          />
        </p>
        <BuscaJogador jogadores={disponiveis} ignorar={ignorar} aoEscolher={escolher} />
        <p className="elo-aviso" aria-live="assertive">
          {aviso}
        </p>
      </li>
      <li className="elo-ligacao falta" aria-hidden="true">
        <span>?</span>
      </li>
      <Jogador id={para} nome={nome(para)} ponta="cesta" lado={corrente.length % 2 ? "e" : "d"} />
    </ol>
  );
}
