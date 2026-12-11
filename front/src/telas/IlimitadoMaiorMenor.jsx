import { useEffect, useMemo, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { sortearRodada, useDados, useGuardado } from "../diarios/ilimitado.js";
import { mostrar, PAUSA_ENTRE_RODADAS } from "../diarios/maiorMenor.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import { useTexto } from "../idioma.js";
import { Cartao, Contando } from "./MaiorMenor.jsx";

const PARTIDA_NOVA = { rodada: null, usados: [], seguidas: 0, resposta: null, zerou: false, recordeBatido: false };
const INICIAL = { ...PARTIDA_NOVA, melhor: 0 };

// Higher or Lower sem fim, até errar (ou até acabarem os jogadores). A cada acerto, quem estava à direita vira a
// referência, e o adversário e a estatística são sorteados.
// resposta: null (esperando o palpite), "certo" ou "errado".
export default function IlimitadoMaiorMenor() {
  const t = useTexto();
  const { dados, erro, tentar } = useDados("maior-menor");
  const [estado, guardar] = useGuardado("maior-menor", INICIAL);
  // O fim da partida só aparece depois de um tempo com o número revelado.
  const [verFim, setVerFim] = useState(false);
  const porId = useMemo(() => new Map((dados ?? []).map((j) => [j.id, j])), [dados]);

  const { rodada, resposta } = estado;
  const a = rodada && porId.get(rodada.a);
  const b = rodada && porId.get(rodada.b);
  const valida = Boolean(a && b);

  function proxima(base, anterior) {
    const nova = sortearRodada(dados, base.usados, anterior);
    setVerFim(false);
    guardar(nova ? { ...base, rodada: nova, resposta: null } : { ...base, resposta: null, zerou: true });
  }

  useEffect(() => {
    if (!dados || estado.zerou) return;
    if (!valida) {
      proxima({ ...estado, ...PARTIDA_NOVA });
      return;
    }
    if (!resposta) return;
    const depois = setTimeout(() => (resposta === "certo" ? proxima(estado, b) : setVerFim(true)), PAUSA_ENTRE_RODADAS);
    return () => clearTimeout(depois);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, valida, resposta, rodada]);

  function responder(maior) {
    if (resposta) return;
    const va = a.numeros[rodada.estatistica];
    const vb = b.numeros[rodada.estatistica];
    const certo = maior ? vb > va : vb < va;
    const seguidas = estado.seguidas + (certo ? 1 : 0);
    guardar({
      ...estado,
      resposta: certo ? "certo" : "errado",
      seguidas,
      usados: [...estado.usados, rodada.a, rodada.b],
      melhor: Math.max(estado.melhor, seguidas),
      recordeBatido: seguidas > estado.melhor || estado.recordeBatido,
    });
  }

  let corpo;
  if (!dados || !valida) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else {
    const { estatistica } = rodada;
    const revelado = Boolean(resposta) || estado.zerou;
    const formatar = (v) => mostrar(estatistica, estatistica.match(/_pj|_pct/) ? v : Math.round(v));
    const acabou = estado.zerou || (resposta === "errado" && verFim);
    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["ilimitado_sequencia", estado.seguidas],
            ["ilimitado_recorde", estado.melhor],
          ]}
        />
        {acabou && (
          <section className={`painel diario-resultado ${estado.zerou ? "acertou" : "errou"}`} aria-live="polite">
            <p className="diario-veredito">
              {estado.zerou ? t("ilimitado_mm_zerou") : t("ilimitado_mm_fim", { n: estado.seguidas })}
            </p>
            <p>{estado.recordeBatido ? t("ilimitado_novo_recorde") : t("ilimitado_mm_recorde", { n: estado.melhor })}</p>
            <div className="acoes">
              <button className="botao botao-principal" onClick={() => proxima({ ...estado, ...PARTIDA_NOVA })}>
                {t("ilimitado_de_novo")}
              </button>
            </div>
          </section>
        )}
        <section className="mm-mesa" aria-live="polite">
          <Cartao jogador={a} rotulo={t("mm_referencia")} valor={mostrar(estatistica, a.numeros[estatistica])} />
          <div className="mm-meio">
            <p className="mm-rotulo">{t("mm_estatistica")}</p>
            <h2 className="mm-estatistica">{t(`mm_estat_${estatistica}`)}</h2>
            {revelado ? (
              <>
                {resposta && (
                  <p className={`mm-veredito ${resposta}`}>{t(resposta === "certo" ? "mm_acertou" : "mm_errou")}</p>
                )}
                <p className="mm-foi">
                  {t(b.numeros[estatistica] > a.numeros[estatistica] ? "mm_foi_maior" : "mm_foi_menor")}
                </p>
              </>
            ) : (
              <>
                <button className="botao mm-botao" onClick={() => responder(true)}>
                  <span aria-hidden="true">↑</span> {t("mm_maior")}
                </button>
                <button className="botao mm-botao" onClick={() => responder(false)}>
                  <span aria-hidden="true">↓</span> {t("mm_menor")}
                </button>
              </>
            )}
          </div>
          <Cartao
            jogador={b}
            rotulo={t("mm_palpite")}
            valor={revelado ? <Contando key={b.id} alvo={b.numeros[estatistica]} formatar={formatar} /> : "?"}
            estado={resposta ?? (estado.zerou ? "certo" : "escondido")}
          />
        </section>
      </>
    );
  }
  return (
    <MolduraIlimitado
      jogo="maior-menor"
      titulo={t("mm_titulo")}
      rodape={t("rodape_mm")}
      regras={[1, 2, 3].map((n) => t(`ilimitado_regra_mm_${n}`))}
      classe="maior-menor"
    >
      {corpo}
    </MolduraIlimitado>
  );
}
