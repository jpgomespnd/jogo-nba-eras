import { useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, salvarProgresso } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import { avaliar, JOGO_RANKING as JOGO, TAMANHO } from "../diarios/ranking.js";
import Ranking from "../diarios/Ranking.jsx";
import { useDia } from "../diarios/useDia.js";
import { useTexto } from "../idioma.js";

// "Where Does He Rank?" do dia. O progresso de cada dia: { lugares, terminou, acertou, pontos }.
export default function JogoDoRanking() {
  const t = useTexto();
  const { n, desafio, erro, tentar } = useDia(JOGO);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const lugares = progresso[n]?.lugares ?? [];

  function colocar(novos) {
    const terminou = novos.length === TAMANHO;
    const { acertou, pontos } = terminou ? avaliar(desafio, novos) : { acertou: false };
    const novo = { ...progresso, [n]: { lugares: novos, terminou, acertou, pontos } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  // Um quadradinho por posição do ranking certo: verde se a pessoa acertou aquele jogador.
  function textoParaCompartilhar() {
    const { ordem, certos, pontos } = avaliar(desafio, lugares);
    const quadrados = ordem.map((k) => (certos[k] ? "🟩" : "🟥")).join("");
    return `${t("ranking_titulo")} #${n} · ${pontos}/${TAMANHO}\n${quadrados}`;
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
    corpo = (
      <Ranking
        key={n}
        desafio={desafio}
        lugares={lugares}
        aoColocar={colocar}
        resultado={
          lugares.length === TAMANHO && (
            <>
              <div className="acoes">
                <BotaoCompartilharDiario jogo={JOGO} texto={textoParaCompartilhar()} />
              </div>
              <Numeros numeros={estatisticas(progresso, n)} acertos="mm_dias_vencidos" />
              <Contagem />
            </>
          )
        }
      />
    );
  }
  return (
    <MolduraDiario jogo={JOGO} n={n} rodape={t("rodape_quadra")}>
      {corpo}
    </MolduraDiario>
  );
}
