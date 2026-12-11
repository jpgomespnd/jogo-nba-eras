import { useEffect } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { avaliar, JOGO_RANKING as JOGO, sortearRanking, TAMANHO } from "../diarios/ranking.js";
import Ranking from "../diarios/Ranking.jsx";
import { useTexto } from "../idioma.js";

const PARTIDA_NOVA = { seguidas: 0, recordeBatido: false };
const INICIAL = { ...PARTIDA_NOVA, desafio: null, lugares: [], acertou: false, melhor: 0 };

// "Where Does He Rank?" sem fim: um ranking sorteado atrás do outro, até ficar abaixo da meta.
export default function IlimitadoRanking() {
  const t = useTexto();
  // Os mesmos jogadores do Higher or Lower; os do ranking são os que têm geração (os mais conhecidos).
  const { dados, erro, tentar } = useDados("maior-menor");
  const [estado, guardar] = useGuardado(JOGO, INICIAL);
  const { desafio, lugares } = estado;

  const proximo = (base) => guardar({ ...base, desafio: sortearRanking(dados), lugares: [], acertou: false });

  useEffect(() => {
    if (dados && !desafio) proximo(estado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, desafio]);

  function colocar(novos) {
    if (novos.length < TAMANHO) {
      guardar({ ...estado, lugares: novos });
      return;
    }
    const { acertou } = avaliar(desafio, novos);
    const seguidas = estado.seguidas + (acertou ? 1 : 0);
    guardar({
      ...estado,
      lugares: novos,
      acertou,
      seguidas,
      melhor: Math.max(estado.melhor, seguidas),
      recordeBatido: seguidas > estado.melhor || estado.recordeBatido,
    });
  }

  function continuar() {
    proximo(estado.acertou ? estado : { ...estado, ...PARTIDA_NOVA });
    window.scrollTo(0, 0);
  }

  let corpo;
  if (!dados || !desafio) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else {
    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["ilimitado_sequencia", estado.seguidas],
            ["ilimitado_recorde", estado.melhor],
          ]}
        />
        <Ranking
          desafio={desafio}
          lugares={lugares}
          aoColocar={colocar}
          resultado={
            <>
              {!estado.acertou && (
                <p>
                  {estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}
                </p>
              )}
              <div className="acoes">
                <button className="botao botao-principal" onClick={continuar}>
                  {t(estado.acertou ? "ranking_proximo" : "ilimitado_de_novo")}
                </button>
              </div>
            </>
          }
        />
      </>
    );
  }
  return (
    <MolduraIlimitado
      jogo={JOGO}
      titulo={t("ranking_titulo")}
      rodape={t("rodape_quadra")}
      regras={[
        t("ranking_ilimitado_regra_1"),
        ...[1, 2, 3].map((r) => t(`ranking_regra_${r}`)),
        t("ranking_ilimitado_regra_2"),
      ]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
