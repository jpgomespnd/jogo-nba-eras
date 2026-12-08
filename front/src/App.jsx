import { useEffect, useState } from "react";
import { limparLink, serieDoLink } from "./compartilhar.js";
import { diarioDoLink } from "./diarios/base.js";
import { temaDaEra, usarIdioma } from "./formato.js";
import { ContextoIdioma, idiomaSalvo, salvarIdioma } from "./idioma.js";
import ConfrontoDoDia from "./telas/ConfrontoDoDia.jsx";
import Diarios from "./telas/Diarios.jsx";
import Escolha from "./telas/Escolha.jsx";
import QuemFez from "./telas/QuemFez.jsx";
import Revelacao from "./telas/Revelacao.jsx";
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
const DIARIOS = ["diarios", "quem-fez", "confronto"];
const DIARIO = DIARIOS.includes(diarioDoLink()) ? diarioDoLink() : null;

export default function App() {
  const [tela, setTela] = useState(LINK ? "serie" : (DIARIO ?? "escolha"));
  const [escolha, setEscolha] = useState(LINK?.escolha ?? ESCOLHA_INICIAL);
  const [semente, setSemente] = useState(LINK?.semente ?? 0);
  const [serie, setSerie] = useState(null);
  const [focarEra, setFocarEra] = useState(false);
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
    setSemente((s) => s + 1);
    irPara("serie");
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
    pagina = <ConfrontoDoDia />;
  } else if (tela === "serie") {
    pagina = (
      <Serie
        key={semente}
        pedido={{ ...confronto, semente, idioma }}
        aoTerminar={(s) => {
          setSerie(s);
          irPara("revelacao");
        }}
        aoNovaSerie={novaSerie}
        aoTrocarTimes={() => irPara("escolha")}
      />
    );
  } else if (tela === "revelacao") {
    pagina = (
      <Revelacao
        confronto={confronto}
        serie={serie}
        aoNovaSerie={novaSerie}
        aoOutraEra={() => irPara("escolha", true)}
        aoTrocarTimes={() => irPara("escolha")}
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
