import { useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, salvarProgresso } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import { avaliar, situacao, JOGO_RANKING as JOGO, TAMANHO } from "../diarios/ranking.js";
import Ranking from "../diarios/Ranking.jsx";
import { useDia } from "../diarios/useDia.js";
import { useTexto } from "../idioma.js";

// "Where Does He Rank?" do dia. O progresso de cada dia: { modo, lugares, terminou, acertou, pontos }.
// Os dias jogados antes de existir o modo Livre não guardam modo: foram no Clássico.
export default function JogoDoRanking() {
  const t = useTexto();
  const { n, desafio, erro, tentar } = useDia(JOGO);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const lugares = progresso[n]?.lugares ?? [];
  const modo = progresso[n]?.modo ?? (lugares.length ? "classico" : null);
  const terminou = progresso[n]?.terminou ?? false;

  function guardarDia(dia) {
    const novo = { ...progresso, [n]: { modo, lugares, terminou: false, ...dia } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  const fechar = (novos) => {
    const { acertou, pontos } = avaliar(desafio, novos);
    guardarDia({ lugares: novos, terminou: true, acertou, pontos });
  };

  // No Clássico o jogo acaba ao colocar o 10º; no Livre, só quando quem joga confirma.
  const colocar = (novos) =>
    modo === "classico" && novos.length === TAMANHO ? fechar(novos) : guardarDia({ lugares: novos, acertou: false });

  // Um quadradinho por posição do ranking certo: verde na posição exata, amarelo a uma de distância, vermelho longe.
  function textoParaCompartilhar() {
    const avaliacao = avaliar(desafio, lugares);
    const { ordem, pontos } = avaliacao;
    const cor = { certo: "🟩", quase: "🟨", errado: "🟥" };
    const quadrados = ordem.map((k) => cor[situacao(avaliacao, k)]).join("");
    const etiqueta = modo === "livre" ? ` (${t("ranking_modo_livre_tag")})` : "";
    return `${t("ranking_titulo")} #${n}${etiqueta} · ${pontos}/${TAMANHO}\n${quadrados}`;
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
        modo={modo}
        terminou={terminou}
        aoEscolherModo={(m) => guardarDia({ modo: m, lugares: [] })}
        aoColocar={colocar}
        aoConfirmar={() => fechar(lugares)}
        resultado={
          terminou && (
            <>
              <div className="acoes">
                <BotaoCompartilharDiario jogo={JOGO} texto={textoParaCompartilhar()} />
              </div>
              <Numeros numeros={estatisticas(progresso, n)} acertos="ranking_dias_vencidos" />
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
