import { useEffect } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import Quadra from "../diarios/Quadra.jsx";
import { avaliar, sortearQuadra } from "../diarios/quadra.js";
import { useTexto } from "../idioma.js";

const PARTIDA_NOVA = { seguidas: 0, recordeBatido: false };
const INICIAL = { ...PARTIDA_NOVA, desafio: null, escolhas: [], terminou: false, acertou: false, melhor: 0 };

// "Which Way?" e "Can You Nail It?" sem fim: quadras sorteadas na hora, até errar uma cesta.
export default function IlimitadoQuadra({ jogo }) {
  const t = useTexto();
  // Os mesmos jogadores do Higher or Lower; os da quadra são os que têm geração.
  const { dados, erro, tentar } = useDados("maior-menor");
  const [estado, guardar] = useGuardado(jogo, INICIAL);
  const { desafio, escolhas } = estado;

  const proxima = (base) =>
    guardar({ ...base, desafio: sortearQuadra(jogo, dados), escolhas: [], terminou: false, acertou: false });

  useEffect(() => {
    if (dados && !desafio) proxima(estado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, desafio]);

  function arremessar() {
    const { acertou } = avaliar(jogo, desafio, escolhas);
    const seguidas = estado.seguidas + (acertou ? 1 : 0);
    guardar({
      ...estado,
      terminou: true,
      acertou,
      seguidas,
      melhor: Math.max(estado.melhor, seguidas),
      recordeBatido: seguidas > estado.melhor || estado.recordeBatido,
    });
  }

  function continuar() {
    proxima(estado.acertou ? estado : { ...estado, ...PARTIDA_NOVA });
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
        <Quadra
          jogo={jogo}
          desafio={desafio}
          escolhas={escolhas}
          fim={estado.terminou}
          aoEscolher={(novas) => guardar({ ...estado, escolhas: novas })}
          aoArremessar={arremessar}
          resultado={
            <>
              {!estado.acertou && (
                <p>
                  {estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}
                </p>
              )}
              <div className="acoes">
                <button className="botao botao-principal" onClick={continuar}>
                  {t(estado.acertou ? "quadra_proxima" : "ilimitado_de_novo")}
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
      jogo={jogo}
      titulo={t(`${jogo}_titulo`)}
      rodape={t("rodape_quadra")}
      regras={[
        t("quadra_ilimitado_regra_1"),
        ...[1, 2, 3, 4].map((r) => t(`${jogo}_regra_${r}`)),
        t("quadra_ilimitado_regra_2"),
      ]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
