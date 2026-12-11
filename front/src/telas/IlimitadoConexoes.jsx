import { useEffect } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { avaliar, embaralhar, JOGO_CONEXOES as JOGO } from "../diarios/conexoes.js";
import Conexoes from "../diarios/Conexoes.jsx";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { useTexto } from "../idioma.js";

const PARTIDA_NOVA = { seguidas: 0, recordeBatido: false };
// desafio: { grupos, jogadores: os 16 perfis embaralhados }; vistos: os números dos desafios que já saíram.
const INICIAL = { ...PARTIDA_NOVA, desafio: null, palpites: [], vistos: [], melhor: 0 };

// "What Connects Them?" sem fim: um desafio atrás do outro, até perder um.
export default function IlimitadoConexoes() {
  const t = useTexto();
  const { dados, erro, tentar } = useDados(JOGO);
  const [estado, guardar] = useGuardado(JOGO, INICIAL);
  const { desafio, palpites } = estado;

  function proximo(base) {
    const { atual, vistos } = proximoDesafio(
      dados.desafios.map((_, k) => k),
      base.vistos,
    );
    const grupos = dados.desafios[atual];
    const ids = new Set(grupos.flatMap((g) => g.jogadores));
    guardar({
      ...base,
      desafio: { grupos, jogadores: embaralhar(dados.jogadores.filter((j) => ids.has(j.id))) },
      palpites: [],
      vistos: [...vistos, atual],
    });
  }

  useEffect(() => {
    if (dados && !desafio) proximo(estado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, desafio]);

  function palpitar(novos) {
    const { acertou } = avaliar(desafio.grupos, novos);
    const seguidas = estado.seguidas + (acertou ? 1 : 0);
    guardar({
      ...estado,
      palpites: novos,
      seguidas,
      melhor: Math.max(estado.melhor, seguidas),
      recordeBatido: seguidas > estado.melhor || estado.recordeBatido,
    });
  }

  const acertou = desafio ? avaliar(desafio.grupos, palpites).acertou : false;

  function continuar() {
    proximo(acertou ? estado : { ...estado, ...PARTIDA_NOVA });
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
        <Conexoes
          key={`${estado.vistos.length}-${estado.vistos.at(-1)}`}
          grupos={desafio.grupos}
          jogadores={desafio.jogadores}
          palpites={palpites}
          aoPalpitar={palpitar}
          resultado={
            <>
              {!acertou && (
                <p>
                  {estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}
                </p>
              )}
              <div className="acoes">
                <button className="botao botao-principal" onClick={continuar}>
                  {t(acertou ? "conexoes_proximo" : "ilimitado_de_novo")}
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
      titulo={t("conexoes_titulo")}
      rodape={t("rodape_conexoes")}
      regras={[
        t("conexoes_ilimitado_regra"),
        ...[1, 2, 3, 4].map((r) => t(`conexoes_regra_${r}`)),
        t("ranking_ilimitado_regra_2"),
      ]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
