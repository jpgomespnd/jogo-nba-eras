import { useCallback, useMemo } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { JOGO_DEEP_CUT as JOGO, PERGUNTA_NOVA, PERGUNTAS, quadradoDe, somar } from "../diarios/deepCut.js";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import PerguntaDeepCut from "../diarios/PerguntaDeepCut.jsx";
import QuadraDeepCut from "../diarios/QuadraDeepCut.jsx";
import RespostasDeepCut from "../diarios/RespostasDeepCut.jsx";
import { useTexto } from "../idioma.js";

// rodada: null antes da primeira "Bola ao alto"; depois { chaves: as 5 perguntas sorteadas, respostas: uma por
// pergunta já aberta, terminou }. melhor: a maior soma de uma rodada; partidas: quantas rodadas fechadas.
const INICIAL = { rodada: null, vistos: [], melhor: 0, partidas: 0, recordeBatido: false };

const arremessosDe = (respostas) => respostas.map((r, k) => ({ nivel: r.nivel, pergunta: k }));

// "Deep Cut" ilimitado: rodadas de 5 perguntas sorteadas, quantas vezes quiser. O recorde é a maior soma de uma rodada.
export default function IlimitadoDeepCut() {
  const t = useTexto();
  const { dados, jogadores, erro, tentar } = useDados(JOGO);
  const [guardado, guardar] = useGuardado(JOGO, INICIAL);
  // Quem jogou a versão antiga (sequência até o primeiro tijolo) tem "resposta" salvo: aquele recorde não vale aqui.
  const estado = useMemo(
    () => ("resposta" in guardado ? { ...INICIAL, vistos: guardado.vistos ?? [] } : guardado),
    [guardado],
  );
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const porChave = useMemo(() => new Map((dados ?? []).map((p) => [p.chave, p])), [dados]);
  const { rodada } = estado;
  const perguntas = rodada?.chaves.map((c) => porChave.get(c)) ?? [];

  // Sorteia 5 perguntas ainda não vistas e abre a primeira (o relógio começa aí).
  function novaRodada() {
    let vistos = estado.vistos;
    const chaves = [];
    for (let k = 0; k < PERGUNTAS; k += 1) {
      const sorteio = proximoDesafio(
        [...porChave.keys()].filter((c) => !chaves.includes(c)),
        vistos,
      );
      chaves.push(sorteio.atual);
      vistos = [...sorteio.vistos, sorteio.atual];
    }
    guardar({ ...estado, vistos, recordeBatido: false, rodada: { chaves, respostas: [PERGUNTA_NOVA()], terminou: false } });
  }

  const mudarAtual = useCallback(
    (resposta) =>
      guardar({ ...estado, rodada: { ...rodada, respostas: [...rodada.respostas.slice(0, -1), resposta] } }),
    [estado, rodada, guardar],
  );

  function abrirProxima() {
    guardar({ ...estado, rodada: { ...rodada, respostas: [...rodada.respostas, PERGUNTA_NOVA()] } });
  }

  function fecharRodada() {
    const pontos = somar(rodada.respostas);
    guardar({
      ...estado,
      melhor: Math.max(estado.melhor, pontos),
      partidas: estado.partidas + 1,
      recordeBatido: pontos > estado.melhor,
      rodada: { ...rodada, terminou: true },
    });
  }

  let corpo;
  if (!dados || !jogadores) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else if (!rodada || perguntas.some((p) => !p)) {
    corpo = (
      <section className="painel dc-comeco">
        <p>{t("deepcut_ilimitado_comeco")}</p>
        <button className="botao botao-principal" onClick={novaRodada}>
          {t("deepcut_bola_ao_alto")}
        </button>
      </section>
    );
  } else if (rodada.terminou) {
    const pontos = somar(rodada.respostas);
    corpo = (
      <>
        <section className="painel diario-resultado acertou" aria-live="polite">
          <p className="diario-kicker">{t("deepcut_ilimitado_total")}</p>
          <p className="diario-veredito">
            <span className="placar-numero">{pontos}</span> {t("deepcut_pts")}
          </p>
          <p className="diario-quadradinhos" aria-hidden="true">
            {rodada.respostas.map(quadradoDe).join("")}
          </p>
          <p>
            {estado.recordeBatido
              ? t("ilimitado_novo_recorde")
              : t("deepcut_ilimitado_fim", { pontos, recorde: estado.melhor })}
          </p>
          <div className="acoes">
            <button className="botao botao-principal" onClick={novaRodada}>
              {t("deepcut_ilimitado_nova")}
            </button>
          </div>
        </section>
        <section className="painel dc-mapa" aria-label={t("deepcut_mapa")}>
          <p className="diario-kicker">{t("deepcut_mapa")}</p>
          <QuadraDeepCut arremessos={arremessosDe(rodada.respostas)} />
        </section>
        <RespostasDeepCut perguntas={perguntas} respostas={rodada.respostas} nomes={nomes} />
      </>
    );
  } else {
    const atual = rodada.respostas.length - 1;
    const ultima = atual === PERGUNTAS - 1;
    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["deepcut_ilimitado_pontos", somar(rodada.respostas)],
            ["ilimitado_recorde", estado.melhor],
          ]}
        />
        <PerguntaDeepCut
          key={`${rodada.chaves[atual]}-${rodada.respostas[atual].inicio}`}
          pergunta={perguntas[atual]}
          resposta={rodada.respostas[atual]}
          rotulo={t("deepcut_pergunta", { n: atual + 1, total: PERGUNTAS })}
          jogadores={jogadores}
          nomes={nomes}
          aoMudar={mudarAtual}
          indice={atual}
          anteriores={arremessosDe(rodada.respostas.slice(0, -1))}
          depois={
            <button className="botao botao-principal" onClick={ultima ? fecharRodada : abrirProxima}>
              {t(ultima ? "deepcut_ver_resultado" : "deepcut_proxima")}
            </button>
          }
        />
      </>
    );
  }
  return (
    <MolduraIlimitado
      jogo={JOGO}
      titulo={t("deepcut_titulo")}
      rodape={t("rodape_deepcut")}
      regras={[t("deepcut_ilimitado_regra_1"), ...[2, 3, 4].map((r) => t(`deepcut_regra_${r}`)), t("deepcut_ilimitado_regra_2")]}
    >
      {corpo}
    </MolduraIlimitado>
  );
}
