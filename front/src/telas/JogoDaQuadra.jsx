import { useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, salvarProgresso } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import Quadra from "../diarios/Quadra.jsx";
import { avaliar } from "../diarios/quadra.js";
import { useDia } from "../diarios/useDia.js";
import { useTexto } from "../idioma.js";

// "Which Way?" (jogo "caminho") e "Can You Nail It?" (jogo "cravar") do dia.
// O progresso de cada dia: { escolhas: [coluna por linha], terminou, acertou, nota }.
export default function JogoDaQuadra({ jogo }) {
  const t = useTexto();
  const { n, desafio, erro, tentar } = useDia(jogo);
  const [progresso, setProgresso] = useState(() => lerProgresso(jogo));
  const escolhas = progresso[n]?.escolhas ?? [];

  function guardarHoje(resultado) {
    const novo = { ...progresso, [n]: resultado };
    setProgresso(novo);
    salvarProgresso(jogo, novo);
  }

  function arremessar() {
    const { acertou, nota } = avaliar(jogo, desafio, escolhas);
    guardarHoje({ escolhas, terminou: true, acertou, nota });
  }

  let corpo;
  if (desafio === undefined) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (desafio === null) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    const { nota, acertou } = progresso[n] ?? {};
    const texto = `${t(`${jogo}_titulo`)} #${n} · ${nota}% ${nota === 100 ? "🎯" : acertou ? "🏀" : "🧱"}`;
    corpo = (
      <Quadra
        key={n}
        jogo={jogo}
        desafio={desafio}
        escolhas={escolhas}
        fim={Boolean(progresso[n]?.terminou)}
        aoEscolher={(novas) => guardarHoje({ escolhas: novas, terminou: false })}
        aoArremessar={arremessar}
        resultado={
          <>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={jogo} texto={texto} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="quadra_cestas" />
            <Contagem />
          </>
        }
      />
    );
  }

  return (
    <MolduraDiario jogo={jogo} n={n} rodape={t("rodape_quadra")}>
      {corpo}
    </MolduraDiario>
  );
}
