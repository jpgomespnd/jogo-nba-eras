import { useEffect, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { avaliar, JOGO_ALVO as JOGO, sortearAlvo } from "../diarios/alvo.js";
import Alvo from "../diarios/Alvo.jsx";
import { carregarJogadores, carregarTotais } from "../diarios/dados.js";
import { useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { useTexto } from "../idioma.js";

const PARTIDA_NOVA = { seguidas: 0, recordeBatido: false };
const INICIAL = { ...PARTIDA_NOVA, desafio: null, escolhas: [], terminou: false, acertou: false, melhor: 0 };

// "How Close?" sem fim: um alvo sorteado atrás do outro, até errar uma cesta.
export default function IlimitadoAlvo() {
  const t = useTexto();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [estado, guardar] = useGuardado(JOGO, INICIAL);
  const { desafio, escolhas } = estado;

  useEffect(() => {
    let ativo = true;
    Promise.all([carregarTotais(), carregarJogadores()])
      .then(([totais, jogadores]) => ativo && setDados({ totais, jogadores }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const proximo = (base) =>
    guardar({ ...base, desafio: sortearAlvo(dados.totais), escolhas: [], terminou: false, acertou: false });

  useEffect(() => {
    if (dados && !desafio) proximo(estado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, desafio]);

  function confirmar() {
    const { acertou } = avaliar(dados.totais, desafio, escolhas);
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
    proximo(estado.acertou ? estado : { ...estado, ...PARTIDA_NOVA });
    window.scrollTo(0, 0);
  }

  let corpo;
  if (!dados || !desafio) {
    corpo = (
      <Aviso
        erro={erro}
        aoTentar={() => {
          setErro(null);
          setTentativa((x) => x + 1);
        }}
      >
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
        <Alvo
          desafio={desafio}
          totais={dados.totais}
          jogadores={dados.jogadores}
          escolhas={escolhas}
          fim={estado.terminou}
          aoEscolher={(novas) => guardar({ ...estado, escolhas: novas })}
          aoConfirmar={confirmar}
          resultado={
            <>
              {!estado.acertou && (
                <p>
                  {estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}
                </p>
              )}
              <div className="acoes">
                <button className="botao botao-principal" onClick={continuar}>
                  {t(estado.acertou ? "alvo_proximo" : "ilimitado_de_novo")}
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
      titulo={t("alvo_titulo")}
      rodape={t("rodape_alvo")}
      regras={[
        t("alvo_ilimitado_regra"),
        ...[1, 2, 3, 4].map((r) => t(`alvo_regra_${r}`)),
        t("quadra_ilimitado_regra_2"),
      ]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
