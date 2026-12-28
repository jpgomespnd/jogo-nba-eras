import { useEffect, useRef } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useTexto } from "../idioma.js";
import { mostrar } from "./maiorMenor.js";
import { aoAlcance, avaliar, caminhoPerfeito, COLUNAS, LINHAS, trocar } from "./quadra.js";

// Anos de estreia de cada linha. Curto, para a linha do passe não cruzar o texto.
const GERACOES = ["1990–99", "2000–09", "2010–14", "2015–17", "2018+"];

const pontosDoPasse = (caminho) => caminho.map((c, l) => `${c + 0.5},${l + 0.5}`).join(" ");

function Jogador({ jogador, estado, escolhido, valor, aoEscolher }) {
  const t = useTexto();
  const [nome, ...resto] = jogador.nome.split(" ");
  return (
    <article className={`quadra-jogador ${estado}`}>
      <FotoDoJogador
        id={jogador.id}
        nome={jogador.nome}
        tamanho={56}
        time={jogador.time}
        temporada={jogador.temporada}
        numero={jogador.camisa}
      />
      <p className="quadra-nome" translate="no">
        <span>{resto.length ? nome : ""}</span>
        <strong>{resto.join(" ") || nome}</strong>
      </p>
      <p className="quadra-valor placar-numero">{valor ?? "?"}</p>
      {aoEscolher && (
        <button
          className="quadra-botao"
          aria-label={t("quadra_passar", { nome: jogador.nome })}
          aria-pressed={escolhido}
          onClick={aoEscolher}
        />
      )}
    </article>
  );
}

// Fica grudado no alto da tela: a estatística, o alvo (no cravar) e o botão de arremessar.
function Placar({ jogo, desafio, escolhas, aoArremessar }) {
  const t = useTexto();
  return (
    <div className="quadra-painel">
      <div>
        <h2 className="quadra-estatistica">{t(`mm_estat_${desafio.estatistica}`)}</h2>
      </div>
      {jogo === "cravar" && (
        <p className="quadra-alvo">
          <span>{t("quadra_alvo")}</span>
          <strong className="placar-numero">{mostrar(desafio.estatistica, desafio.alvo)}</strong>
        </p>
      )}
      <button className="botao botao-principal" disabled={escolhas.length < LINHAS} onClick={aoArremessar}>
        {escolhas.length < LINHAS ? t("quadra_escolhidos", { n: escolhas.length }) : t("quadra_arremessar")}
      </button>
    </div>
  );
}

// Depois do arremesso, a régua: até onde a soma chegou e onde estava a meta (o alvo no cravar, o caminho perfeito no
// caminho). Passou do alvo, a barra fica vermelha.
function Regua({ jogo, soma, meta, ver }) {
  const t = useTexto();
  const fim = Math.max(meta, soma) * 1.1 || 1;
  const passou = jogo === "cravar" && soma > meta;
  const diferenca = Math.abs(meta - soma);
  return (
    <div className="quadra-regua">
      <div className="quadra-regua-barra" aria-hidden="true">
        <span className={passou ? "passou" : ""} style={{ width: `${(100 * soma) / fim}%` }} />
        <i style={{ left: `${(100 * meta) / fim}%` }} />
      </div>
      <p className="quadra-regua-texto">
        <span>0</span>
        <span>
          {diferenca === 0
            ? t("quadra_na_meta")
            : t(passou ? "quadra_passou" : "quadra_faltou", { n: ver(diferenca) })}
        </span>
        <span>{ver(meta)}</span>
      </p>
    </div>
  );
}

// A quadra dos dois jogos: placar, as cinco gerações e a cesta. escolhas: uma coluna por linha já escolhida; dá para
// trocar até arremessar, e só então (fim) os números aparecem.
// resultado: o que aparece depois do arremesso (botões e números), abaixo do veredito.
export default function Quadra({ jogo, desafio, escolhas, fim, aoEscolher, aoArremessar, resultado }) {
  const t = useTexto();
  const perfeito = fim ? caminhoPerfeito(jogo, desafio) : null;
  const nota = fim ? avaliar(jogo, desafio, escolhas) : null;
  const ver = (v) => mostrar(desafio.estatistica, v);

  // No celular a quadra é mais alta que a tela: ao arremessar, ela sobe até o resultado. Não vale ao reabrir o jogo.
  const painelDoFim = useRef(null);
  const jaTinhaAcabado = useRef(fim);
  useEffect(() => {
    if (fim && !jaTinhaAcabado.current) {
      const semMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      painelDoFim.current?.scrollIntoView({ block: "center", behavior: semMovimento ? "auto" : "smooth" });
    }
    jaTinhaAcabado.current = fim;
  }, [fim]);

  function estadoDe(l, c) {
    const classes = [];
    // A última escolha antes desta linha: dali, cada linha a mais alcança uma coluna a mais.
    const antes = Math.min(l, escolhas.length) - 1;
    if (escolhas[l] === c) classes.push("escolhido");
    else if (antes >= 0 && Math.abs(c - escolhas[antes]) > l - antes) classes.push("longe");
    else if (l <= escolhas.length) classes.push("livre");
    if (perfeito?.[l] === c) classes.push("perfeito");
    return classes.join(" ");
  }

  return (
    <>
      {fim ? (
        <section
          ref={painelDoFim}
          className={`painel diario-resultado ${nota.acertou ? "acertou" : "errou"}`}
          aria-live="polite"
        >
          <p className="diario-kicker">{t(`mm_estat_${desafio.estatistica}`)}</p>
          <p className="diario-veredito">
            {t(nota.perfeito ? `${jogo}_perfeito` : nota.acertou ? "quadra_cesta" : "quadra_errou")}{" "}
            <span className="placar-numero">{nota.nota}%</span>
          </p>
          <p>{t(`${jogo}_fim`, { soma: ver(nota.soma), meta: ver(nota.meta) })}</p>
          <Regua jogo={jogo} soma={nota.soma} meta={nota.meta} ver={ver} />
          {resultado}
        </section>
      ) : (
        <Placar jogo={jogo} desafio={desafio} escolhas={escolhas} aoArremessar={aoArremessar} />
      )}
      <div className={`quadra ${fim ? "fim" : ""}`}>
        <svg className="quadra-bola" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="14" />
          <path d="M2 16 H30 M16 2 V30 M6 6 Q16 16 6 26 M26 6 Q16 16 26 26" />
        </svg>
        <div className="quadra-linhas">
          <svg
            className="quadra-passes"
            viewBox={`0 0 ${COLUNAS} ${LINHAS}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline points={pontosDoPasse(escolhas)} />
            {perfeito && <polyline className="perfeito" points={pontosDoPasse(perfeito)} />}
          </svg>
          {desafio.linhas.map((linha, l) => (
            <div className="quadra-linha" key={l} role="group" aria-label={t(`quadra_geracao_${l}`)}>
              <p className="quadra-geracao" aria-hidden="true">
                {GERACOES[l]}
              </p>
              {linha.map((jogador, c) => (
                <Jogador
                  key={jogador.id}
                  jogador={jogador}
                  estado={estadoDe(l, c)}
                  escolhido={escolhas[l] === c}
                  valor={fim ? ver(jogador.valor) : null}
                  aoEscolher={
                    !fim && l <= escolhas.length && (l === 0 || aoAlcance(escolhas[l - 1], c))
                      ? () => aoEscolher(trocar(escolhas, l, c))
                      : undefined
                  }
                />
              ))}
            </div>
          ))}
        </div>
        <svg className={`quadra-cesta ${nota?.acertou ? "caiu" : ""}`} viewBox="0 0 80 48" aria-hidden="true">
          <path d="M14 10 L24 42 L56 42 L66 10 M27 10 L34 42 M40 10 L40 42 M53 10 L46 42 M19 26 L61 26" />
          <ellipse cx="40" cy="10" rx="30" ry="6" />
        </svg>
      </div>
      {fim && (
        <p className="quadra-legenda">
          <span>{t("quadra_seu_caminho")}</span>
          <span className="perfeito">{t("quadra_caminho_perfeito")}</span>
        </p>
      )}
    </>
  );
}
