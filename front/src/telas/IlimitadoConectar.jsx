import { useEffect, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { JOGO_CONECTAR as JOGO, situacao } from "../diarios/conectar.js";
import Conectar from "../diarios/Conectar.jsx";
import { carregarCompanheiros } from "../diarios/dados.js";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { useTexto } from "../idioma.js";

const PARTIDA_NOVA = { seguidas: 0, recordeBatido: false };
// vistos: os números das duplas que já saíram.
const INICIAL = { ...PARTIDA_NOVA, desafio: null, corrente: [], errados: [], vistos: [], melhor: 0 };

// "Can You Connect Them?" sem fim: uma dupla atrás da outra, até perder uma.
export default function IlimitadoConectar() {
  const t = useTexto();
  const { dados, jogadores, erro, tentar } = useDados(JOGO);
  const [companheiros, setCompanheiros] = useState(null);
  const [erroDosElencos, setErroDosElencos] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [estado, guardar] = useGuardado(JOGO, INICIAL);
  const { desafio, corrente, errados } = estado;

  useEffect(() => {
    let ativo = true;
    carregarCompanheiros()
      .then((c) => ativo && setCompanheiros(c))
      .catch((e) => ativo && setErroDosElencos(e.message));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function proximo(base) {
    const { atual, vistos } = proximoDesafio(
      dados.map((_, k) => k),
      base.vistos,
    );
    guardar({ ...base, desafio: dados[atual], corrente: [], errados: [], vistos: [...vistos, atual] });
  }

  useEffect(() => {
    if (dados && !desafio) proximo(estado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, desafio]);

  let corpo;
  if (!dados || !companheiros || !desafio) {
    corpo = (
      <Aviso
        erro={erro ?? erroDosElencos}
        aoTentar={() => {
          tentar();
          setErroDosElencos(null);
          setTentativa((x) => x + 1);
        }}
      >
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else {
    const { acertou } = situacao(companheiros, desafio, corrente, errados);

    const mudar = (novo) => {
      const ganhou = situacao(companheiros, desafio, novo.corrente, novo.errados).acertou;
      const seguidas = estado.seguidas + (ganhou ? 1 : 0);
      guardar({
        ...estado,
        ...novo,
        seguidas,
        melhor: Math.max(estado.melhor, seguidas),
        recordeBatido: seguidas > estado.melhor || estado.recordeBatido,
      });
    };

    const continuar = () => {
      proximo(acertou ? estado : { ...estado, ...PARTIDA_NOVA });
      window.scrollTo(0, 0);
    };

    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["ilimitado_sequencia", estado.seguidas],
            ["ilimitado_recorde", estado.melhor],
          ]}
        />
        <Conectar
          key={`${estado.vistos.length}-${estado.vistos.at(-1)}`}
          desafio={desafio}
          companheiros={companheiros}
          jogadores={jogadores}
          corrente={corrente}
          errados={errados}
          aoMudar={mudar}
          resultado={
            <>
              {!acertou && (
                <p>
                  {estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}
                </p>
              )}
              <div className="acoes">
                <button className="botao botao-principal" onClick={continuar}>
                  {t(acertou ? "conectar_proximo" : "ilimitado_de_novo")}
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
      titulo={t("conectar_titulo")}
      rodape={t("rodape_conectar")}
      regras={[
        t("conectar_ilimitado_regra"),
        ...[1, 2, 3, 4].map((r) => t(`conectar_regra_${r}`)),
        t("ranking_ilimitado_regra_2"),
      ]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
