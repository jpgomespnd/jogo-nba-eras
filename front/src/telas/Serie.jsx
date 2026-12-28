import { useCallback, useEffect, useRef, useState } from "react";
import { api, usePedido } from "../api.js";
import BotaoCompartilhar from "../componentes/BotaoCompartilhar.jsx";
import BoxScore from "../componentes/BoxScore.jsx";
import CartaoJogo from "../componentes/CartaoJogo.jsx";
import { ComemoracaoSerie } from "../componentes/Comemoracoes.jsx";
import FinalNarrado, { EscolhaDoFinal } from "../componentes/FinalNarrado.jsx";
import { Nome, NomesDaSerie } from "../componentes/Nome.jsx";
import MiniCartoes from "../componentes/MiniCartoes.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { rotuloDaEra } from "../formato.js";
import { useTexto } from "../idioma.js";
import { DURACAO } from "../duracoes.js";
import { conferir, resultadoDaSerie, textoDoPlacar } from "../diarios/confronto.js";
import { useCoresDosTimes } from "../visual.js";

const PAUSA_DO_AUTOMATICO = 2200;
const PAUSA_DO_INICIO = 700;

// Quatro pontos por time: os cheios são as vitórias na série.
function Pontos({ lado, vitorias }) {
  return (
    <span className={`pontos lado-${lado}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={i < vitorias ? "cheio" : undefined} />
      ))}
    </span>
  );
}

// Série do Confronto do Dia: o palpite fica à vista e, no fim, os pontos. palpite: o do diário.
function PalpiteDoDia({ serie, palpite, terminou }) {
  const t = useTexto();
  if (!palpite?.serie) return null;
  const time = serie[palpite.serie.lado === "a" ? "time_a" : "time_b"];
  const texto = t("confronto_seu_palpite", {
    time: <Nome>{time.sigla}</Nome>,
    placar: textoDoPlacar(palpite.serie),
    mvp: <Nome>{palpite.nomeDoMvp}</Nome>,
  });
  if (!terminou) return <p className="serie-palpite">{texto}</p>;
  const { acertos, pontos } = conferir(palpite, resultadoDaSerie(serie), palpite.nomeDoMvp);
  const itens = [
    ["confronto_item_vencedor", acertos.vencedor],
    ["confronto_item_placar", acertos.placar],
    ["confronto_item_mvp", acertos.mvp],
  ];
  return (
    <section className={`painel serie-palpite-fim ${acertos.vencedor ? "acertou" : "errou"}`} aria-live="polite">
      <p className="diario-veredito">{t("confronto_pontos", { n: pontos })}</p>
      <p>{texto}</p>
      <p className="serie-palpite-itens">
        {itens.map(([chave, ok]) => (
          <span key={chave}>
            {t(chave)} {ok ? "✅" : "❌"}
          </span>
        ))}
      </p>
    </section>
  );
}

// diario: { palpite, aoVerPontos } quando a série é a do Confronto do Dia (sem trocar de times nem jogar de novo).
export default function Serie({ pedido, aoTerminar, aoFimDaSerie, aoNovaSerie, aoTrocarTimes, diario }) {
  const [revelados, setRevelados] = useState(0);
  const [atual, setAtual] = useState(0);
  // Final em aberto: { indice, modo: "escolher" | "narrar" }.
  const [final, setFinal] = useState(null);
  const [automatico, setAutomatico] = useState(false);
  // Jogos cujo final foi acompanhado lance a lance.
  const [narrados, setNarrados] = useState(() => new Set());
  // Comemoração do time que fechou a série, na tela por alguns segundos.
  const [festa, setFesta] = useState(false);
  // Índice do jogo com o box score aberto no pop-up.
  const [box, setBox] = useState(null);
  const t = useTexto();

  // Uma série nova (outra semente) remonta a tela pelo key no App, então o estado já começa zerado.
  const { dados: serie, erro, tentarDeNovo } = usePedido(api.serie, JSON.stringify(pedido));

  const total = serie?.jogos.length ?? 0;
  const terminou = serie && revelados === total;
  const rodando = automatico && !terminou;

  const mostrar = useCallback(
    (indice) => {
      setFinal(null);
      setRevelados(indice + 1);
      setAtual(indice);
      if (indice === total - 1) setFesta(true);
    },
    [total],
  );

  // Avisa quem abriu a série assim que o último jogo aparece (o Confronto do Dia guarda os pontos aqui,
  // sem esperar o clique em "Revelar as chances").
  useEffect(() => {
    if (terminou) aoFimDaSerie?.(serie);
  }, [terminou, serie, aoFimDaSerie]);

  useEffect(() => {
    if (!festa) return;
    const fim = setTimeout(() => setFesta(false), DURACAO.serie);
    return () => clearTimeout(fim);
  }, [festa]);

  const avancar = useCallback(
    (direto) => {
      const jogo = serie.jogos[revelados];
      if (!direto && jogo.inicio_do_final !== null) setFinal({ indice: revelados, modo: "escolher" });
      else mostrar(revelados);
    },
    [serie, revelados, mostrar],
  );

  // O clique em "Começar a série" já foi na tela de escolha: o jogo 1 aparece logo depois de a série chegar
  // (uma pausa curta mostra o confronto antes).
  const comecou = useRef(false);
  useEffect(() => {
    if (!serie || comecou.current || revelados > 0) return;
    const inicio = setTimeout(() => {
      comecou.current = true;
      avancar(false);
    }, PAUSA_DO_INICIO);
    return () => clearTimeout(inicio);
  }, [serie, revelados, avancar]);

  // No automático os finais apertados são simulados direto, sem pop-up.
  useEffect(() => {
    if (!rodando) return;
    const passo = setTimeout(() => avancar(true), revelados === 0 ? 0 : PAUSA_DO_AUTOMATICO);
    return () => clearTimeout(passo);
  }, [rodando, revelados, avancar]);

  const terminarFinal = useCallback(() => {
    if (final.modo === "narrar") setNarrados((n) => new Set(n).add(final.indice));
    mostrar(final.indice);
  }, [final, mostrar]);
  const cores = useCoresDosTimes(serie?.time_a, serie?.time_b);

  if (!serie) {
    return (
      <div className="tela">
        <Topo />
        <main className="conteudo">
          <Aviso
            erro={erro}
            aoTentar={tentarDeNovo}
          >
            {t("montando_serie", { era: rotuloDaEra(pedido.era) })}
          </Aviso>
        </main>
      </div>
    );
  }

  const { time_a: a, time_b: b } = serie;
  const ultimo = serie.jogos[revelados - 1];
  const vitorias = { a: ultimo?.vitorias_a ?? 0, b: ultimo?.vitorias_b ?? 0 };
  const narrando = final?.modo === "narrar";
  let situacao = t("serie_empatada", { a: 0, b: 0 });
  const lider = <Nome>{vitorias.a > vitorias.b ? a.sigla : b.sigla}</Nome>;
  if (terminou) situacao = t("vence_serie", { lider, b: Math.min(vitorias.a, vitorias.b) });
  else if (vitorias.a !== vitorias.b)
    situacao = t("lidera", { lider, a: Math.max(vitorias.a, vitorias.b), b: Math.min(vitorias.a, vitorias.b) });
  else if (revelados) situacao = t("serie_empatada", { a: vitorias.a, b: vitorias.b });

  let palco;
  if (narrando) palco = <FinalNarrado key={final.indice} jogo={serie.jogos[final.indice]} serie={serie} aoTerminar={terminarFinal} />;
  else if (revelados) palco = (
      <CartaoJogo
        key={atual}
        jogo={serie.jogos[atual]}
        serie={serie}
        narrado={narrados.has(atual)}
        aoAbrirBox={() => setBox(atual)}
      />
    );
  else
    palco = (
      <div className="cartao-jogo cartao-vazio">
        <p className="manchete">
          <Nome>{a.nome}</Nome> {a.temporada} vs <Nome>{b.nome}</Nome> {b.temporada}
        </p>
        <p>
          {t("ate_sete_jogos", { era: rotuloDaEra(serie.era) })}
        </p>
      </div>
    );

  return (
    <NomesDaSerie serie={serie}>
      <div className="tela" style={cores}>
        <Topo>
          <span className="topo-info">
            <Nome>{a.sigla}</Nome> {a.temporada} vs <Nome>{b.sigla}</Nome> {b.temporada} · {rotuloDaEra(serie.era)}
          </span>
          {!diario && (
            <button className="botao botao-discreto" onClick={aoTrocarTimes}>
              {t("trocar_times")}
            </button>
          )}
        </Topo>

        <main className="conteudo serie">
          <div className="placar-serie" aria-live="polite">
            <span className={`placar-serie-time led lado-a ${vitorias.a > vitorias.b ? "aceso" : ""}`} translate="no">{a.sigla}</span>
            <Pontos lado="a" vitorias={vitorias.a} />
            <span className="placar-numero placar-serie-numero">
              {vitorias.a}-{vitorias.b}
            </span>
            <Pontos lado="b" vitorias={vitorias.b} />
            <span className={`placar-serie-time led lado-b ${vitorias.b > vitorias.a ? "aceso" : ""}`} translate="no">{b.sigla}</span>
            <span className="placar-serie-situacao">{situacao}</span>
          </div>

          {diario && <PalpiteDoDia serie={serie} palpite={diario.palpite} terminou={terminou} />}

          <MiniCartoes
            serie={serie}
            revelados={revelados}
            atual={narrando ? -1 : atual}
            aoVivo={narrando ? final.indice : -1}
            aoEscolher={(i) => {
              setAtual(i);
              setBox(i);
            }}
          />

          <div className="serie-corpo">
            {palco}
            <aside className="controles" aria-label={t("controles")}>
              {terminou ? (
                <>
                  {diario && (
                    <button className="botao botao-principal" onClick={diario.aoVerPontos}>
                      {t("confronto_ver_pontos")}
                    </button>
                  )}
                  <button className={`botao ${diario ? "" : "botao-principal"}`} onClick={() => aoTerminar(serie)}>
                    {t("revelar")}
                  </button>
                  <BotaoCompartilhar serie={serie} />
                </>
              ) : (
                <>
                  <button className="botao botao-principal" onClick={() => avancar(false)} disabled={automatico || !!final}>
                    {revelados ? t("proximo_jogo") : t("comecar_serie")}
                  </button>
                  <button className="botao" onClick={() => setAutomatico((v) => !v)} disabled={!!final} aria-pressed={automatico}>
                    {automatico ? t("parar_automatico") : t("automatico")}
                  </button>
                  <button className="botao" onClick={() => mostrar(total - 1)} disabled={narrando}>
                    {t("pular_para_o_fim")}
                  </button>
                </>
              )}
              {!diario && (
                <button className="botao" onClick={aoNovaSerie}>
                  {t("jogar_de_novo")}
                </button>
              )}
              {terminou && !diario && (
                <button className="botao" onClick={aoTrocarTimes}>
                  {t("outro_confronto")}
                </button>
              )}
            </aside>
          </div>
        </main>

        {box !== null && <BoxScore key={box} jogo={serie.jogos[box]} serie={serie} aoFechar={() => setBox(null)} />}

        {final?.modo === "escolher" && (
          <EscolhaDoFinal
            jogo={serie.jogos[final.indice]}
            serie={serie}
            aoAcompanhar={() => setFinal({ ...final, modo: "narrar" })}
            aoSimular={terminarFinal}
          />
        )}

        {festa && (
          <ComemoracaoSerie
            time={vitorias.a > vitorias.b ? a : b}
            lado={vitorias.a > vitorias.b ? "a" : "b"}
            placar={`${Math.max(vitorias.a, vitorias.b)}-${Math.min(vitorias.a, vitorias.b)}`}
          />
        )}

        <Rodape>{t("rodape_serie")}</Rodape>
      </div>
    </NomesDaSerie>
  );
}
