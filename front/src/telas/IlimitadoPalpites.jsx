import { useEffect, useMemo } from "react";
import BotaoConfirmar from "../componentes/BotaoConfirmar.jsx";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { Aviso } from "../componentes/Moldura.jsx";
import { quadradinhos } from "../diarios/base.js";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import { textosDasPistas as pistasDaCarreira } from "../diarios/carreira.jsx";
import { dataPorExtenso, PULOU_A_PISTA, textosDasPistas as pistasDaLinha } from "../diarios/quemFez.jsx";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { useIdioma, useTexto } from "../idioma.js";
import * as Carreira from "./Carreira.jsx";
import * as QuemFez from "./QuemFez.jsx";

const PALPITES = 6;
const INICIAL = { atual: null, vistos: [], palpites: [], fim: null, sequencia: 0, melhor: 0, jogados: 0, acertos: 0 };

const chaveDaLinha = (d) => `${d.pistas.data}:${d.jogador}`;
const chaveDaCarreira = (d) => String(d.jogador);

// "Whose Career?" e "Quem fez essa linha?": um desafio por vez, com 6 palpites, pistas e o botão de desistir.
// fim: null (jogando), "acertou", "errou" ou "pulou" (desistiu; o nome antigo fica para não perder o que está guardado).
// pularPista: mostra o botão de pular a pista (gasta um palpite e abre a próxima).
function JogoDePalpites({ jogo, chave, titulo, rodape, classe, pularPista = false, children }) {
  const t = useTexto();
  const { dados, jogadores, erro, tentar } = useDados(jogo);
  const [estado, guardar] = useGuardado(jogo, INICIAL);
  const porChave = useMemo(() => new Map((dados ?? []).map((d) => [chave(d), d])), [dados, chave]);
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const desafio = porChave.get(estado.atual);

  function sortearOutro() {
    guardar({ ...estado, ...proximoDesafio([...porChave.keys()], estado.vistos), palpites: [], fim: null });
  }

  // Primeira visita, ou um desafio guardado que saiu da lista.
  const faltaSortear = dados !== null && !desafio;
  useEffect(() => {
    if (faltaSortear) sortearOutro();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faltaSortear]);

  function encerrar(fim, palpites) {
    const sequencia = fim === "acertou" ? estado.sequencia + 1 : 0;
    guardar({
      ...estado,
      palpites,
      fim,
      vistos: [...estado.vistos, estado.atual],
      sequencia,
      melhor: Math.max(estado.melhor, sequencia),
      jogados: estado.jogados + (fim === "pulou" ? 0 : 1),
      acertos: estado.acertos + (fim === "acertou" ? 1 : 0),
    });
  }

  function palpitar(id) {
    if (estado.fim) return;
    const palpites = [...estado.palpites, id];
    if (id === desafio.jogador) encerrar("acertou", palpites);
    else if (palpites.length >= PALPITES) encerrar("errou", palpites);
    else guardar({ ...estado, palpites });
  }

  let corpo;
  if (!desafio || !jogadores) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else {
    const nome = nomes.get(desafio.jogador);
    const acertou = estado.fim === "acertou";
    const acao = estado.fim ? (
      <section className={`painel diario-resultado ${acertou ? "acertou" : "errou"}`} aria-live="polite">
        <div className="carreira-revelado">
          <FotoDoJogador
            id={desafio.jogador}
            nome={nome}
            iniciais={desafio.pistas.iniciais}
            time={desafio.time_atual}
            temporada={desafio.linhas?.at(-1).temporada}
            numero={desafio.camisa}
          />
          <div>
            <p className="diario-veredito">
              {acertou
                ? t("acertou_em", { n: estado.palpites.length })
                : t(estado.fim === "pulou" ? "desistiu" : "nao_foi_dessa_vez")}
            </p>
            <p className="diario-resposta">{t("era_ele", { nome: <strong translate="no">{nome}</strong> })}</p>
            <p aria-hidden="true">{quadradinhos({ palpites: estado.palpites, acertou })}</p>
          </div>
        </div>
        <div className="acoes">
          <button className="botao botao-principal" onClick={sortearOutro}>
            {t("ilimitado_proximo")}
          </button>
        </div>
      </section>
    ) : (
      <section className="diario-palpite" aria-labelledby="titulo-palpite">
        <h2 id="titulo-palpite" className="titulo-secao">
          {t("palpite_n_de", { n: estado.palpites.length + 1, total: PALPITES })}
        </h2>
        <BuscaJogador key={estado.atual} jogadores={jogadores} aoEscolher={palpitar} ignorar={estado.palpites} />
        <div className="palpite-botoes">
          {pularPista && estado.palpites.length < PALPITES - 1 && (
            <button type="button" className="botao botao-discreto" onClick={() => palpitar(PULOU_A_PISTA)}>
              {t("pular_pista")}
            </button>
          )}
          <BotaoConfirmar className="botao botao-discreto" aoConfirmar={() => encerrar("pulou", estado.palpites)}>
            {t("desistir")}
          </BotaoConfirmar>
        </div>
      </section>
    );
    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["ilimitado_sequencia", estado.sequencia],
            ["ilimitado_recorde", estado.melhor],
            ["ilimitado_acertos", `${estado.acertos}/${estado.jogados}`],
          ]}
        />
        {children({ desafio, estado, nomes, acao })}
      </>
    );
  }
  return (
    <MolduraIlimitado
      jogo={jogo}
      titulo={titulo}
      rodape={rodape}
      regras={[1, 2, 3].map((n) => t(`ilimitado_regra_palpites_${n}`))}
      classe={classe}
    >
      {corpo}
    </MolduraIlimitado>
  );
}

export function IlimitadoCarreira() {
  const t = useTexto();
  return (
    <JogoDePalpites
      jogo="carreira"
      chave={chaveDaCarreira}
      titulo={t("carreira_titulo")}
      rodape={t("rodape_carreira")}
      classe="diario-largo carreira"
      pularPista
    >
      {({ desafio, estado, nomes, acao }) => (
        <div className="carreira-colunas">
          {acao}
          <Carreira.Palpites palpites={estado.palpites} resposta={desafio.jogador} nomes={nomes} />
          <Carreira.Tabela linhas={desafio.linhas} />
          <Carreira.Pistas
            pistas={pistasDaCarreira(desafio.pistas, t)}
            abertas={estado.fim ? 5 : Math.min(5, estado.palpites.length)}
          />
        </div>
      )}
    </JogoDePalpites>
  );
}

export function IlimitadoQuemFez() {
  const t = useTexto();
  const idioma = useIdioma();
  return (
    <JogoDePalpites
      jogo="quem-fez"
      chave={chaveDaLinha}
      titulo={t("quem_fez_titulo")}
      rodape={t("rodape_diario")}
      classe="diario-largo"
      pularPista
    >
      {({ desafio, estado, nomes, acao }) => (
        <div className="diario-colunas">
          <div className="diario-coluna">
            <QuemFez.Linha
              linha={desafio.linha}
              erros={estado.palpites.filter((id) => id !== desafio.jogador).length}
            />
            {acao}
          </div>
          <div className="diario-coluna">
            <QuemFez.Palpites palpites={estado.palpites} resposta={desafio.jogador} nomes={nomes} />
            <QuemFez.Pistas
              pistas={pistasDaLinha(desafio.pistas, t)}
              abertas={estado.fim ? 6 : Math.min(6, 1 + estado.palpites.length)}
            />
            {estado.fim && <p className="diario-jogo">{dataPorExtenso(desafio.pistas.data, idioma)}</p>}
          </div>
        </div>
      )}
    </JogoDePalpites>
  );
}
