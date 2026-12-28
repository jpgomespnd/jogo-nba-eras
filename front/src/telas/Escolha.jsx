import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import CartaTime from "../componentes/CartaTime.jsx";
import { Nome } from "../componentes/Nome.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { numero, porcento, rotuloDaEra } from "../formato.js";
import { useIdioma, useTexto } from "../idioma.js";
import { useCoresDosTimes } from "../visual.js";

// Os times de cada temporada são pedidos uma vez só por idioma (os selos de estilo vêm traduzidos).
const timesPorTemporada = new Map();
function buscarTimes(temporada, idioma) {
  const chave = `${temporada}|${idioma}`;
  if (!timesPorTemporada.has(chave)) {
    const pedido = api.times(temporada, idioma);
    pedido.catch(() => timesPorTemporada.delete(chave));
    timesPorTemporada.set(chave, pedido);
  }
  return timesPorTemporada.get(chave);
}

// Chance de o jogo aleatório ser um clássico.
const CHANCE_DE_CLASSICO = 0.25;
const caiuClassico = () => Math.random() < CHANCE_DE_CLASSICO;

// Séries famosas que nunca aconteceram: de vez em quando o jogo aleatório cai numa delas. [temporada, id] de cada
// time e a era.
const CLASSICOS = [
  { a: ["1995-96", 1610612741], b: ["2016-17", 1610612744], era: "anos 2010" },
  { a: ["1985-86", 1610612738], b: ["1986-87", 1610612747], era: "anos 80" },
  { a: ["2000-01", 1610612747], b: ["1996-97", 1610612741], era: "anos 90" },
  { a: ["1988-89", 1610612765], b: ["2016-17", 1610612744], era: "anos 80" },
  { a: ["2012-13", 1610612748], b: ["1995-96", 1610612741], era: "anos 90" },
  { a: ["1970-71", 1610612749], b: ["2022-23", 1610612743], era: "anos 2020" },
  { a: ["1971-72", 1610612747], b: ["2023-24", 1610612738], era: "anos 70" },
  { a: ["1993-94", 1610612745], b: ["2003-04", 1610612765], era: "anos 2000" },
  { a: ["2013-14", 1610612759], b: ["1996-97", 1610612762], era: "anos 90" },
  { a: ["2005-06", 1610612756], b: ["2014-15", 1610612744], era: "anos 2020" },
  { a: ["1982-83", 1610612755], b: ["2008-09", 1610612747], era: "anos 2000" },
  { a: ["2015-16", 1610612739], b: ["1990-91", 1610612741], era: "anos 2010" },
];

// Times que todo mundo queria ver, mesmo sem título: [temporada, id].
const TIMES_ESPECIAIS = [
  // Showtime Lakers nos anos sem título.
  ["1983-84", 1610612747], ["1985-86", 1610612747], ["1988-89", 1610612747], ["1989-90", 1610612747], ["1990-91", 1610612747],
  // Suns do "Seven Seconds or Less".
  ["2004-05", 1610612756], ["2005-06", 1610612756], ["2006-07", 1610612756],
  // Grizzlies do "Grit and Grind".
  ["2010-11", 1610612763], ["2012-13", 1610612763],
  // Thunder de Durant, Westbrook e Harden, e depois de Westbrook e Paul George.
  ["2010-11", 1610612760], ["2011-12", 1610612760], ["2017-18", 1610612760], ["2018-19", 1610612760],
  // Clippers da "Lob City".
  ["2012-13", 1610612746], ["2013-14", 1610612746], ["2014-15", 1610612746],
  // Rockets de Harden.
  ["2014-15", 1610612745], ["2017-18", 1610612745], ["2018-19", 1610612745],
  // Kings de Webber, Bibby e Peja.
  ["2000-01", 1610612758], ["2002-03", 1610612758],
  // Finalistas que ficaram sem o título: 76ers de Iverson, Knicks de Ewing, Magic de Shaq e Penny, Pacers de Reggie
  // Miller, Blazers de Drexler, Celtics de Bird e o Heat de LeBron, Wade e Bosh.
  ["2000-01", 1610612755], ["1993-94", 1610612752], ["1994-95", 1610612753], ["1999-00", 1610612754],
  ["1991-92", 1610612757], ["1986-87", 1610612738], ["2010-11", 1610612748], ["2013-14", 1610612748],
];

// Time especial: campeão, ritmo de 60 vitórias em 82 jogos (vale para as temporadas mais curtas) ou da lista acima.
const ehEspecial = (time, temporada) =>
  time.campeao ||
  time.vitorias / (time.vitorias + time.derrotas) >= 60 / 82 ||
  TIMES_ESPECIAIS.some(([temp, id]) => temp === temporada && id === time.id);

const ehClassico = (escolha) =>
  CLASSICOS.some((c) =>
    [[c.a, c.b], [c.b, c.a]].some(([x, y]) =>
      x[0] === escolha.a.temporada && x[1] === escolha.a.id && y[0] === escolha.b.temporada && y[1] === escolha.b.id,
    ),
  );

const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

export default function Escolha({ escolha, setEscolha, aoComecar, focarEra }) {
  const [temporadas, setTemporadas] = useState([]);
  const [eras, setEras] = useState([]);
  const [times, setTimes] = useState({});
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  // Enquanto o jogo aleatório busca os times, as escolhas ficam travadas (senão o sorteio apagaria o que mudou).
  const [sorteando, setSorteando] = useState(false);
  const secaoEras = useRef(null);
  const idioma = useIdioma();
  const t = useTexto();

  useEffect(() => {
    Promise.all([api.temporadas(), api.eras(idioma)])
      .then(([t, e]) => {
        setTemporadas(t);
        setEras(e);
      })
      .catch((e) => setErro(e.message));
  }, [tentativa, idioma]);

  useEffect(() => {
    for (const temporada of [escolha.a.temporada, escolha.b.temporada]) {
      buscarTimes(temporada, idioma)
        .then((lista) => setTimes((atual) => ({ ...atual, [temporada]: lista })))
        .catch((e) => setErro(e.message));
    }
  }, [escolha.a.temporada, escolha.b.temporada, tentativa, idioma]);

  useEffect(() => {
    if (focarEra && eras.length) secaoEras.current?.scrollIntoView({ block: "center" });
  }, [focarEra, eras.length]);

  const timeDe = (lado) => times[escolha[lado].temporada]?.find((t) => t.id === escolha[lado].id);
  const timeA = timeDe("a");
  const timeB = timeDe("b");
  const cores = useCoresDosTimes(timeA && { id: timeA.id, temporada: escolha.a.temporada }, timeB && { id: timeB.id, temporada: escolha.b.temporada });

  // O menu muda na hora e o cartão mostra "carregando" até os times da temporada chegarem; se a franquia não
  // existia naquela temporada, fica o primeiro time da lista.
  function trocarTemporada(lado, temporada) {
    setEscolha((e) => ({ ...e, [lado]: { ...e[lado], temporada } }));
    buscarTimes(temporada, idioma).then((lista) => {
      setEscolha((e) => {
        if (e[lado].temporada !== temporada || lista.some((t) => t.id === e[lado].id)) return e;
        return { ...e, [lado]: { temporada, id: lista[0].id } };
      });
    });
  }

  // Jogo aleatório: sorteia os dois times (temporada e franquia) e a era em que a série é jogada. Uma vez em quatro,
  // é um clássico que nunca aconteceu.
  async function sortearJogo() {
    if (caiuClassico()) {
      sortearClassico();
      return;
    }
    setSorteando(true);
    try {
      const sorteio = { era: sortear(eras).nome };
      const temporadasSorteadas = { a: sortear(temporadas), b: sortear(temporadas) };
      const listas = await Promise.all(["a", "b"].map((lado) => buscarTimes(temporadasSorteadas[lado], idioma)));
      ["a", "b"].forEach((lado, i) => {
        sorteio[lado] = { temporada: temporadasSorteadas[lado], id: sortear(listas[i]).id };
      });
      setEscolha((e) => ({ ...e, ...sorteio }));
    } catch (e) {
      setErro(e.message);
    } finally {
      setSorteando(false);
    }
  }

  // Um clássico, sem repetir o que está na tela.
  function sortearClassico() {
    const mesmo = (c) => c.a[0] === escolha.a.temporada && c.a[1] === escolha.a.id && c.b[0] === escolha.b.temporada;
    const c = sortear(CLASSICOS.filter((c) => !mesmo(c)));
    setEscolha((e) => ({ ...e, a: { temporada: c.a[0], id: c.a[1] }, b: { temporada: c.b[0], id: c.b[1] }, era: c.era }));
  }

  if (erro || !temporadas.length) {
    return (
      <div className="tela">
        <Topo />
        <main className="conteudo">
          <Aviso erro={erro} aoTentar={() => {
            setErro(null);
            setTentativa((n) => n + 1);
          }}>
            {t("carregando_temporadas")}
          </Aviso>
        </main>
      </div>
    );
  }

  const cartas = [
    ["a", t("time_a"), timeA],
    ["b", t("time_b"), timeB],
  ].map(([lado, rotulo, time]) => (
    <CartaTime
      key={lado}
      lado={lado}
      rotulo={rotulo}
      temporadas={temporadas}
      temporada={escolha[lado].temporada}
      times={times[escolha[lado].temporada]}
      time={time}
      aoTrocarTemporada={(t) => trocarTemporada(lado, t)}
      aoTrocarTime={(id) => setEscolha((e) => ({ ...e, [lado]: { ...e[lado], id } }))}
      desativado={sorteando}
    />
  ));

  // VS dourado: dois campeões. Prata: um dos clássicos, ou dois times especiais.
  const brilhoDoVs =
    timeA && timeB
      ? timeA.campeao && timeB.campeao
        ? "de-ouro"
        : ehClassico(escolha) || (ehEspecial(timeA, escolha.a.temporada) && ehEspecial(timeB, escolha.b.temporada))
          ? "de-prata"
          : ""
      : "";

  const indiceDaEra = eras.findIndex((e) => e.nome === escolha.era);
  const eraAtual = eras[indiceDaEra];
  const escolherEra = (nome) => setEscolha((e) => ({ ...e, era: nome }));

  // Setas trocam de era dentro do grupo, como em qualquer grupo de opções.
  function andarComSetas(evento) {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[evento.key];
    if (!passo) return;
    evento.preventDefault();
    const proxima = (indiceDaEra + passo + eras.length) % eras.length;
    escolherEra(eras[proxima].nome);
    evento.currentTarget.querySelectorAll("button")[proxima].focus();
  }

  const opcoesDeMando = [
    ["a", timeA ? <><Nome>{timeA.sigla}</Nome> {escolha.a.temporada}</> : t("time_a")],
    ["b", timeB ? <><Nome>{timeB.sigla}</Nome> {escolha.b.temporada}</> : t("time_b")],
    ["neutro", t("quadra_neutra")],
  ];

  return (
    <div className="tela" style={cores}>
      <Topo>
        <span className="topo-info">{t("subtitulo_escolha")}</span>
      </Topo>
      <main className="conteudo escolha">
        <section className="era-heroi" ref={secaoEras} aria-labelledby="titulo-era">
          <h1 className="chamada-titulo">{t("chamada")}</h1>
          <p className="era-heroi-kicker" id="titulo-era">
            {t("escolha_a_era")}
          </p>
          <p className="era-heroi-nome era-rotulo" aria-live="polite">
            {rotuloDaEra(escolha.era)}
          </p>
          {eraAtual && (
            <>
              <p className="era-heroi-descricao">{eraAtual.descricao}</p>
              <ul className="era-heroi-chips">
                <li>
                  {t("posses_por_jogo", { n: <b className="placar-numero">{numero(eraAtual.ritmo, 1)}</b> })}
                </li>
                <li>
                  {eraAtual.volume_de_3 > 0
                    ? t("arremessos_de_3", { n: <b className="placar-numero">{porcento(eraAtual.volume_de_3)}</b> })
                    : t("sem_linha_de_3")}
                </li>
              </ul>
            </>
          )}
          <div
            className="seletor-eras"
            role="radiogroup"
            aria-labelledby="titulo-era"
            style={{ "--indice": Math.max(0, indiceDaEra), "--quantas": eras.length }}
            onKeyDown={andarComSetas}
          >
            {eras.map((era) => (
              <button
                key={era.nome}
                role="radio"
                aria-checked={escolha.era === era.nome}
                tabIndex={escolha.era === era.nome ? 0 : -1}
                className="seletor-era era-rotulo"
                disabled={sorteando}
                onClick={() => escolherEra(era.nome)}
              >
                {era.rotulo}
              </button>
            ))}
            <span className="seletor-led" aria-hidden="true" />
          </div>
        </section>

        <div className="duelo">
          {cartas[0]}
          <div className={`versus ${brilhoDoVs}`} aria-hidden="true">
            <span>vs</span>
            <small>{t("melhor_de_7")}</small>
          </div>
          {cartas[1]}
        </div>

        <div className="rodape-escolha">
          <fieldset className="mando">
            <legend className="titulo-secao">{t("mando")}</legend>
            <div className="mando-opcoes">
              {opcoesDeMando.map(([valor, texto]) => (
                <label key={valor} className="mando-opcao">
                  <input
                    type="radio"
                    name="mando"
                    value={valor}
                    checked={escolha.mando === valor}
                    onChange={() => setEscolha((e) => ({ ...e, mando: valor }))}
                  />
                  {texto}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="acoes">
            <button className="botao" onClick={sortearJogo} disabled={sorteando} aria-busy={sorteando}>
              {t(sorteando ? "sorteando" : "jogo_aleatorio")}
            </button>
            <button className="botao botao-principal" onClick={aoComecar} disabled={!timeA || !timeB || sorteando}>
              {t("comecar_serie")}
            </button>
          </div>
        </div>
      </main>
      <Rodape>{t("rodape_escolha")}</Rodape>
    </div>
  );
}
