import { useCallback, useMemo } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { JOGO_DEEP_CUT as JOGO, PERGUNTA_NOVA, pontosDe } from "../diarios/deepCut.js";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado, { PlacarIlimitado } from "../diarios/MolduraIlimitado.jsx";
import PerguntaDeepCut from "../diarios/PerguntaDeepCut.jsx";
import { useTexto } from "../idioma.js";

// resposta: null antes de tocar em "Bola ao alto" (o relógio só começa aí). pontos: os da sequência atual, que
// acaba no primeiro tijolo; melhor: a maior soma de uma sequência.
const INICIAL = { atual: null, resposta: null, pontos: 0, certas: 0, melhor: 0, recordeBatido: false, vistos: [] };

// "Deep Cut" sem fim: uma pergunta sorteada atrás da outra, somando pontos até o primeiro tijolo.
export default function IlimitadoDeepCut() {
  const t = useTexto();
  const { dados, jogadores, erro, tentar } = useDados(JOGO);
  const [estado, guardar] = useGuardado(JOGO, INICIAL);
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const porChave = useMemo(() => new Map((dados ?? []).map((p) => [p.chave, p])), [dados]);
  const pergunta = porChave.get(estado.atual);

  function abrir(base) {
    const { atual, vistos } = proximoDesafio([...porChave.keys()], base.vistos);
    guardar({ ...base, atual, vistos: [...vistos, atual], resposta: PERGUNTA_NOVA() });
  }

  const mudar = useCallback(
    (resposta) => {
      if (!estado.resposta.fim && resposta.fim) {
        const pontos = estado.pontos + pontosDe(resposta);
        const acertou = resposta.nivel !== null;
        guardar({
          ...estado,
          resposta,
          pontos,
          certas: estado.certas + (acertou ? 1 : 0),
          melhor: Math.max(estado.melhor, pontos),
          recordeBatido: estado.recordeBatido || pontos > estado.melhor,
        });
        return;
      }
      guardar({ ...estado, resposta });
    },
    [estado, guardar],
  );

  let corpo;
  if (!dados || !jogadores) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else if (!estado.resposta || !pergunta) {
    corpo = (
      <section className="painel dc-comeco">
        <p>{t("deepcut_ilimitado_comeco")}</p>
        <button className="botao botao-principal" onClick={() => abrir(estado)}>
          {t("deepcut_bola_ao_alto")}
        </button>
      </section>
    );
  } else {
    const tijolo = estado.resposta.fim && estado.resposta.nivel === null;
    const recomecar = () => abrir({ ...estado, pontos: 0, certas: 0, recordeBatido: false });
    corpo = (
      <>
        <PlacarIlimitado
          itens={[
            ["deepcut_ilimitado_pontos", estado.pontos],
            ["ilimitado_recorde", estado.melhor],
          ]}
        />
        <PerguntaDeepCut
          key={`${estado.atual}-${estado.resposta.inicio}`}
          pergunta={pergunta}
          resposta={estado.resposta}
          rotulo={t("deepcut_ilimitado_rotulo", { n: estado.certas })}
          jogadores={jogadores}
          nomes={nomes}
          aoMudar={mudar}
          indice={estado.certas % 5}
          depois={
            tijolo ? (
              <>
                <p>
                  {estado.recordeBatido
                    ? t("ilimitado_novo_recorde")
                    : t("deepcut_ilimitado_fim", { pontos: estado.pontos, recorde: estado.melhor })}
                </p>
                <button className="botao botao-principal" onClick={recomecar}>
                  {t("ilimitado_de_novo")}
                </button>
              </>
            ) : (
              <button className="botao botao-principal" onClick={() => abrir(estado)}>
                {t("deepcut_proxima")}
              </button>
            )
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
