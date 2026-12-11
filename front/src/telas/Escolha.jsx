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

  // Jogo aleatório: sorteia os dois times (temporada e franquia) e a era em que a série é jogada.
  async function sortearJogo() {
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
          <div className="versus" aria-hidden="true">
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
