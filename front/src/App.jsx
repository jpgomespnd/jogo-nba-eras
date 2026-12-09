import { useEffect, useState } from "react";
import { limparLink, serieDoLink } from "./compartilhar.js";
import { diarioDoLink, hojeLocal, numeroDoDia } from "./diarios/base.js";
import { registrarSerie } from "./diarios/confronto.js";
import { carregarIndiceDoConfronto } from "./diarios/dados.js";
import { temaDaEra, usarIdioma } from "./formato.js";
import { ContextoIdioma, idiomaSalvo, salvarIdioma } from "./idioma.js";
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
const DIARIOS = ["diarios", "quem-fez", "confronto", "top100"];
const DIARIO = DIARIOS.includes(diarioDoLink()) ? diarioDoLink() : null;

export default function App() {
  const [tela, setTela] = useState(LINK ? "serie" : (DIARIO ?? "escolha"));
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

  // O endereço volta a ser o do site: recarregar a página não reabre a série do link.
  useEffect(limparLink, []);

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

  let pagina;
  if (tela === "diarios") {
    pagina = <Diarios />;
  } else if (tela === "quem-fez") {
    pagina = <QuemFez />;
  } else if (tela === "confronto") {
    pagina = <ConfrontoDoDia aoAssistir={assistirConfronto} />;
  } else if (tela === "top100") {
    pagina = <Top100 />;
  } else if (tela === "serie") {
    pagina = (
      <Serie
        key={semente}
        pedido={{ ...confronto, semente, idioma }}
        aoTerminar={(s) => {
          if (diaDoConfronto) registrarSerie(diaDoConfronto, s);
          setSerie(s);
          irPara("revelacao");
        }}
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
