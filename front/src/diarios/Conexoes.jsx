import { useEffect, useRef, useState } from "react";
import LuzesDeErro from "./LuzesDeErro.jsx";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useIdioma, useTexto } from "../idioma.js";
import { avaliar, CHANCES, embaralhar, jaTentou, POR_GRUPO } from "./conexoes.js";

function Jogador({ jogador, escolhido, aoTocar }) {
  const [nome, ...resto] = jogador.nome.split(" ");
  return (
    <article className={`con-jogador ${escolhido ? "escolhido" : ""}`}>
      <FotoDoJogador
        id={jogador.id}
        nome={jogador.nome}
        tamanho={56}
        time={jogador.time}
        temporada={jogador.temporada}
        numero={jogador.camisa}
      />
      <p className="con-nome" translate="no">
        <span>{resto.length ? nome : ""}</span>
        <strong>{resto.join(" ") || nome}</strong>
      </p>
      <button className="con-botao" aria-label={jogador.nome} aria-pressed={escolhido} onClick={aoTocar} />
    </article>
  );
}

// O jogo: os grupos já descobertos em cima e os jogadores que faltam embaixo.
// grupos: [{ en, pt, jogadores: [ids] }]; jogadores: os 16 perfis; palpites: [[4 ids]].
// resultado: o que aparece no fim (botões e números), abaixo do veredito.
export default function Conexoes({ grupos, jogadores, palpites, aoPalpitar, resultado }) {
  const t = useTexto();
  const idioma = useIdioma();
  const [escolhidos, setEscolhidos] = useState([]);
  const [ordem, setOrdem] = useState(() => jogadores.map((j) => j.id));
  const [aviso, setAviso] = useState(null);
  const { achados, erros, acertou, terminou } = avaliar(grupos, palpites);
  const porId = new Map(jogadores.map((j) => [j.id, j]));
  const livres = ordem.filter((id) => !achados.some((k) => grupos[k].jogadores.includes(id)));
  const aMostrar = terminou ? [...achados, ...grupos.map((_, k) => k).filter((k) => !achados.includes(k))] : achados;

  // Ao terminar, a tela sobe até o resultado. Não vale ao reabrir um jogo já terminado.
  const painel = useRef(null);
  const jaTinhaAcabado = useRef(terminou);
  useEffect(() => {
    if (terminou && !jaTinhaAcabado.current) painel.current?.scrollIntoView({ block: "nearest" });
    jaTinhaAcabado.current = terminou;
  }, [terminou]);

  function tocar(id) {
    setAviso(null);
    setEscolhidos((atuais) => {
      if (atuais.includes(id)) return atuais.filter((x) => x !== id);
      return atuais.length < POR_GRUPO ? [...atuais, id] : atuais;
    });
  }

  function confirmar() {
    if (jaTentou(palpites, escolhidos)) {
      setAviso("conexoes_repetido");
      return;
    }
    const novos = [...palpites, escolhidos];
    const depois = avaliar(grupos, novos);
    const certo = depois.achados.length > achados.length;
    // Errou: a escolha fica na tela, para trocar só quem não cabe.
    if (certo) setEscolhidos([]);
    setAviso(certo ? "conexoes_achou" : depois.falta1 ? "conexoes_falta1" : "conexoes_errou");
    aoPalpitar(novos);
  }

  return (
    <>
      {terminou && (
        <section ref={painel} className={`painel diario-resultado ${acertou ? "acertou" : "errou"}`} aria-live="polite">
          <p className="diario-veredito">
            {t(acertou ? (erros === 0 ? "conexoes_perfeito" : "conexoes_vitoria") : "nao_foi_dessa_vez")}{" "}
            <span className="placar-numero">{`${achados.length}/${grupos.length}`}</span>
          </p>
          {resultado}
        </section>
      )}
      {aMostrar.length > 0 && (
        <ul className="con-grupos">
          {aMostrar.map((k) => (
            <li key={k} className={`con-grupo cor-${k} ${achados.includes(k) ? "" : "faltou"}`}>
              <strong>{grupos[k][idioma] ?? grupos[k].en}</strong>
              <span translate="no">{grupos[k].jogadores.map((id) => porId.get(id).nome).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
      {!terminou && (
        <>
          <div className="con-grade">
            {livres.map((id) => (
              <Jogador
                key={id}
                jogador={porId.get(id)}
                escolhido={escolhidos.includes(id)}
                aoTocar={() => tocar(id)}
              />
            ))}
          </div>
          <div className="con-painel">
            <p className="con-chances">
              <LuzesDeErro erros={erros} total={CHANCES} rotulo={t("conexoes_chances", { n: CHANCES - erros })} />
            </p>
            <p className="con-aviso" aria-live="polite">
              {aviso ? t(aviso) : t("conexoes_pedido")}
            </p>
            <div className="con-acoes">
              <button className="botao" onClick={() => setOrdem(embaralhar(ordem))}>
                {t("conexoes_embaralhar")}
              </button>
              <button
                className="botao botao-principal"
                disabled={escolhidos.length < POR_GRUPO}
                onClick={confirmar}
              >
                {escolhidos.length < POR_GRUPO
                  ? t("conexoes_escolhidos", { n: escolhidos.length })
                  : t("conexoes_confirmar")}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
