import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { buscaDaSerie, guardarTelaNoLink, serieDoLink } from "./compartilhar.js";
import { diarioDoLink, hojeLocal, numeroDoDia } from "./diarios/base.js";
import { JOGO_CONFRONTO, registrarSerie } from "./diarios/confronto.js";
import { lerProgresso } from "./diarios/base.js";
import { TELAS_ILIMITADAS } from "./diarios/ilimitado.js";
import { JOGO_ALVO } from "./diarios/alvo.js";
import { JOGO_CONECTAR } from "./diarios/conectar.js";
import { JOGO_DEEP_CUT } from "./diarios/deepCut.js";
import { JOGO_CONEXOES } from "./diarios/conexoes.js";
import { JOGOS_DA_QUADRA } from "./diarios/quadra.js";
import { JOGO_RANKING } from "./diarios/ranking.js";
import { carregarIndiceDoConfronto } from "./diarios/dados.js";
import { temaDaEra, usarIdioma } from "./formato.js";
import { ContextoIdioma, idiomaSalvo, salvarIdioma } from "./idioma.js";
import Carreira from "./telas/Carreira.jsx";
import IlimitadoAlvo from "./telas/IlimitadoAlvo.jsx";
import IlimitadoConectar from "./telas/IlimitadoConectar.jsx";
import IlimitadoDeepCut from "./telas/IlimitadoDeepCut.jsx";
import DeepCut from "./telas/DeepCut.jsx";
import IlimitadoConexoes from "./telas/IlimitadoConexoes.jsx";
import IlimitadoMaiorMenor from "./telas/IlimitadoMaiorMenor.jsx";
import { IlimitadoCarreira, IlimitadoQuemFez } from "./telas/IlimitadoPalpites.jsx";
import IlimitadoQuadra from "./telas/IlimitadoQuadra.jsx";
import IlimitadoRanking from "./telas/IlimitadoRanking.jsx";
import IlimitadoTop100 from "./telas/IlimitadoTop100.jsx";
import JogoDaQuadra from "./telas/JogoDaQuadra.jsx";
import JogoDasConexoes from "./telas/JogoDasConexoes.jsx";
import JogoDeConectar from "./telas/JogoDeConectar.jsx";
import JogoDoAlvo from "./telas/JogoDoAlvo.jsx";
import JogoDoRanking from "./telas/JogoDoRanking.jsx";
import Legal from "./telas/Legal.jsx";
import MaiorMenor from "./telas/MaiorMenor.jsx";
import ConfrontoDoDia from "./telas/ConfrontoDoDia.jsx";
import Diarios from "./telas/Diarios.jsx";
import Escolha from "./telas/Escolha.jsx";
import QuemFez from "./telas/QuemFez.jsx";
import Revelacao from "./telas/Revelacao.jsx";
import Top100 from "./telas/Top100.jsx";
import { ContextoInicio, ContextoNavegar, ContextoTela } from "./navegacao.js";
import Serie from "./telas/Serie.jsx";
import { ContextoVisual, salvarVisual, visualSalvo } from "./visual.js";

const ESCOLHA_INICIAL = {
  a: { temporada: "2009-10", id: 1610612747 },
  b: { temporada: "2016-17", id: 1610612744 },
  era: "anos 90",
  mando: "a",
};

// Quem abre um link compartilhado cai direto na mesma série (mesmos times, era, mando e semente).
const LINK = serieDoLink();
// O resultado de um jogo diário compartilhado traz ?diario=quem-fez: quem abre cai direto no jogo de hoje.
const DIARIOS = [
  "diarios",
  "quem-fez",
  "confronto",
  "top100",
  "carreira",
  "maior-menor",
  ...JOGOS_DA_QUADRA,
  JOGO_ALVO,
  JOGO_RANKING,
  JOGO_CONEXOES,
  JOGO_CONECTAR,
  JOGO_DEEP_CUT,
  ...TELAS_ILIMITADAS,
];
const DIARIO = DIARIOS.includes(diarioDoLink()) ? diarioDoLink() : null;
// ?pagina=termos ou ?pagina=privacidade abre direto a página legal.
const PAGINAS_LEGAIS = ["termos", "privacidade"];
const PAGINA = new URLSearchParams(location.search).get("pagina");
const LEGAL = PAGINAS_LEGAIS.includes(PAGINA) ? PAGINA : null;

export default function App() {
  const [tela, setTela] = useState(LINK ? "serie" : (DIARIO ?? LEGAL ?? "escolha"));
  const [escolha, setEscolha] = useState(LINK?.escolha ?? ESCOLHA_INICIAL);
  const [semente, setSemente] = useState(LINK?.semente ?? 0);
  const [serie, setSerie] = useState(null);
  const [focarEra, setFocarEra] = useState(false);
  // A série na tela é a do Confronto do Dia (o número do dia): no fim, o resultado vai para o diário.
  const [diaDoConfronto, setDiaDoConfronto] = useState(null);
  const [visual, setVisual] = useState(visualSalvo);
  const [idioma, setIdioma] = useState(idiomaSalvo);
  usarIdioma(idioma);

  // A interface veste a era escolhida, já na tela de escolha, a não ser que o visual seja escuro ou claro.
  const tema = visual === "era" ? temaDaEra(escolha.era) : visual;
  useEffect(() => {
    document.documentElement.dataset.era = tema;
    salvarVisual(visual);
  }, [tema, visual]);

  useEffect(() => {
    document.documentElement.lang = idioma === "pt" ? "pt-BR" : "en";
    salvarIdioma(idioma);
  }, [idioma]);

  // O servidor grátis dorme quando fica parado: quem entra por um jogo diário já o acorda para o simulador.
  useEffect(() => {
    api.saude().catch(() => {});
  }, []);

  // O endereço volta a ser o do site: recarregar a página não reabre a série do link.

  function irPara(proxima, era = false) {
    setFocarEra(era);
    setTela(proxima);
    window.scrollTo(0, 0);
  }

  function novaSerie() {
    setDiaDoConfronto(null);
    setSemente((s) => s + 1);
    irPara("serie");
  }

  async function assistirConfronto(dia) {
    const { inicio } = await carregarIndiceDoConfronto();
    setDiaDoConfronto(numeroDoDia(inicio, hojeLocal()));
    setEscolha({
      a: { temporada: dia.a.temporada, id: dia.a.id },
      b: { temporada: dia.b.temporada, id: dia.b.id },
      era: dia.era,
      mando: "neutro",
    });
    setSemente(dia.semente);
    irPara("serie");
  }

  // Depois do Confronto do Dia: os mesmos times de novo, com outro resultado ou em outra era. Não vale pontos.
  function ressimularConfronto(dia, era) {
    setDiaDoConfronto(null);
    setEscolha({
      a: { temporada: dia.a.temporada, id: dia.a.id },
      b: { temporada: dia.b.temporada, id: dia.b.id },
      era,
      mando: "neutro",
    });
    setSemente(Math.floor(Math.random() * 1_000_000_000));
    irPara("serie");
  }

  function trocarTimes() {
    setDiaDoConfronto(null);
    irPara("escolha");
  }

  const confronto = {
    temporada_a: escolha.a.temporada,
    time_a: escolha.a.id,
    temporada_b: escolha.b.temporada,
    time_b: escolha.b.id,
    era: escolha.era,
    mando: escolha.mando,
  };

  // Recarregar a página volta para a mesma tela (a revelação reabre a série, que é a mesma pela semente).
  const busca = DIARIOS.includes(tela)
    ? `diario=${tela}`
    : PAGINAS_LEGAIS.includes(tela)
      ? `pagina=${tela}`
      : tela === "serie" || tela === "revelacao"
        ? String(buscaDaSerie(confronto, semente))
        : "";
  const primeiraTela = useRef(true);
  useEffect(() => {
    guardarTelaNoLink(busca, primeiraTela.current);
    primeiraTela.current = false;
  }, [busca]);

  // O "voltar" e o "avançar" do navegador trocam de tela dentro do site, lendo a tela do endereço.
  useEffect(() => {
    function aoVoltar() {
      const link = serieDoLink();
      const busca = new URLSearchParams(location.search);
      const diario = busca.get("diario");
      const pagina = busca.get("pagina");
      setFocarEra(false);
      if (link) {
        setDiaDoConfronto(null);
        setEscolha(link.escolha);
        setSemente(link.semente);
        setTela("serie");
      } else {
        setTela(DIARIOS.includes(diario) ? diario : PAGINAS_LEGAIS.includes(pagina) ? pagina : "escolha");
      }
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, []);

  let pagina;
  if (tela === "diarios") {
    pagina = <Diarios />;
  } else if (tela === "quem-fez") {
    pagina = <QuemFez />;
  } else if (tela === "confronto") {
    pagina = <ConfrontoDoDia aoAssistir={assistirConfronto} aoRessimular={ressimularConfronto} />;
  } else if (PAGINAS_LEGAIS.includes(tela)) {
    pagina = <Legal pagina={tela} />;
  } else if (tela === "maior-menor") {
    pagina = <MaiorMenor />;
  } else if (tela === "carreira") {
    pagina = <Carreira />;
  } else if (tela === "top100") {
    pagina = <Top100 />;
  } else if (tela === "quem-fez-ilimitado") {
    pagina = <IlimitadoQuemFez />;
  } else if (tela === "carreira-ilimitado") {
    pagina = <IlimitadoCarreira />;
  } else if (tela === "maior-menor-ilimitado") {
    pagina = <IlimitadoMaiorMenor />;
  } else if (tela === "top100-ilimitado") {
    pagina = <IlimitadoTop100 />;
  } else if (tela === JOGO_CONECTAR) {
    pagina = <JogoDeConectar />;
  } else if (tela === `${JOGO_CONECTAR}-ilimitado`) {
    pagina = <IlimitadoConectar />;
  } else if (tela === JOGO_DEEP_CUT) {
    pagina = <DeepCut />;
  } else if (tela === `${JOGO_DEEP_CUT}-ilimitado`) {
    pagina = <IlimitadoDeepCut />;
  } else if (tela === JOGO_CONEXOES) {
    pagina = <JogoDasConexoes />;
  } else if (tela === `${JOGO_CONEXOES}-ilimitado`) {
    pagina = <IlimitadoConexoes />;
  } else if (tela === JOGO_RANKING) {
    pagina = <JogoDoRanking />;
  } else if (tela === `${JOGO_RANKING}-ilimitado`) {
    pagina = <IlimitadoRanking />;
  } else if (tela === JOGO_ALVO) {
    pagina = <JogoDoAlvo />;
  } else if (tela === `${JOGO_ALVO}-ilimitado`) {
    pagina = <IlimitadoAlvo />;
  } else if (JOGOS_DA_QUADRA.includes(tela)) {
    pagina = <JogoDaQuadra key={tela} jogo={tela} />;
  } else if (JOGOS_DA_QUADRA.includes(tela.replace("-ilimitado", ""))) {
    pagina = <IlimitadoQuadra key={tela} jogo={tela.replace("-ilimitado", "")} />;
  } else if (tela === "serie") {
    pagina = (
      <Serie
        key={semente}
        pedido={{ ...confronto, semente, idioma }}
        aoTerminar={(s) => {
          setSerie(s);
          irPara("revelacao");
        }}
        aoFimDaSerie={diaDoConfronto ? (s) => registrarSerie(diaDoConfronto, s) : undefined}
        diario={
          diaDoConfronto
            ? { palpite: lerProgresso(JOGO_CONFRONTO)[diaDoConfronto], aoVerPontos: () => irPara("confronto") }
            : undefined
        }
        aoNovaSerie={novaSerie}
        aoTrocarTimes={trocarTimes}
      />
    );
  } else if (tela === "revelacao") {
    pagina = (
      <Revelacao
        confronto={confronto}
        serie={serie}
        aoNovaSerie={novaSerie}
        aoOutraEra={() => {
          setDiaDoConfronto(null);
          irPara("escolha", true);
        }}
        aoTrocarTimes={trocarTimes}
        aoVoltarAoDiario={diaDoConfronto ? () => irPara("confronto") : undefined}
      />
    );
  } else {
    pagina = <Escolha escolha={escolha} setEscolha={setEscolha} focarEra={focarEra} aoComecar={() => irPara("serie")} />;
  }

  return (
    <ContextoIdioma value={{ idioma, setIdioma }}>
      <ContextoVisual value={{ visual, tema, setVisual }}>
        <ContextoInicio value={() => irPara("escolha")}>
          <ContextoNavegar value={irPara}>
            <ContextoTela value={tela}>{pagina}</ContextoTela>
          </ContextoNavegar>
        </ContextoInicio>
      </ContextoVisual>
    </ContextoIdioma>
  );
}
