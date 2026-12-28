import { useCallback, useEffect, useMemo, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, salvarProgresso } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarJogadores } from "../diarios/dados.js";
import {
  JOGO_DEEP_CUT as JOGO,
  PERGUNTA_NOVA,
  PERGUNTAS,
  PONTOS_PARA_VENCER,
  quadradoDe,
  somar,
} from "../diarios/deepCut.js";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import PerguntaDeepCut from "../diarios/PerguntaDeepCut.jsx";
import QuadraDeepCut from "../diarios/QuadraDeepCut.jsx";
import RespostasDeepCut from "../diarios/RespostasDeepCut.jsx";
import { useDia } from "../diarios/useDia.js";
import { useTexto } from "../idioma.js";

// Os arremessos do dia para a quadra: um por pergunta fechada, no nível em que caiu (null é tijolo).
const arremessosDe = (respostas) => respostas.map((r, k) => ({ nivel: r.nivel, pergunta: k }));

// "Deep Cut" do dia. O progresso de cada dia: { respostas: [uma por pergunta aberta], terminou, acertou, pontos }.
// Uma pergunta só abre (e o relógio só começa) quando quem joga toca no botão.
export default function DeepCut() {
  const t = useTexto();
  const { n, desafio, erro, tentar } = useDia(JOGO);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [jogadores, setJogadores] = useState(null);
  const [erroJogadores, setErroJogadores] = useState(null);
  useEffect(() => {
    carregarJogadores()
      .then(setJogadores)
      .catch((e) => setErroJogadores(e.message));
  }, []);
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);

  const dia = progresso[n] ?? { respostas: [] };
  const { respostas } = dia;
  const atual = respostas.length - 1;

  const guardar = useCallback(
    // terminou: só quando quem joga pede o resultado, depois de ver onde caiu o último arremesso.
    (novas, terminou = false) => {
      const pontos = somar(novas);
      setProgresso((antes) => {
        const novo = { ...antes, [n]: { respostas: novas, terminou, acertou: terminou && pontos >= PONTOS_PARA_VENCER, pontos } };
        salvarProgresso(JOGO, novo);
        return novo;
      });
    },
    [n],
  );

  const mudarAtual = useCallback((r) => guardar([...respostas.slice(0, -1), r]), [guardar, respostas]);
  const abrirProxima = () => guardar([...respostas, PERGUNTA_NOVA()]);

  function textoParaCompartilhar() {
    return `${t("deepcut_titulo")} #${n} · ${somar(respostas)} ${t("deepcut_pts")}\n${respostas.map(quadradoDe).join("")}`;
  }

  let corpo;
  if (desafio === undefined || (!jogadores && !erroJogadores)) {
    corpo = (
      <Aviso erro={erro ?? erroJogadores} aoTentar={tentar}>
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (desafio === null) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else if (dia.terminou) {
    corpo = (
      <>
        <section className={`painel diario-resultado ${dia.acertou ? "acertou" : "errou"}`} aria-live="polite">
          <p className="diario-kicker">{t("deepcut_total")}</p>
          <p className="diario-veredito">
            <span className="placar-numero">{dia.pontos}</span> {t("deepcut_pts")}
          </p>
          <p className="diario-quadradinhos" aria-hidden="true">
            {respostas.map(quadradoDe).join("")}
          </p>
          <div className="acoes">
            <BotaoCompartilharDiario jogo={JOGO} texto={textoParaCompartilhar()} />
          </div>
          <Numeros numeros={estatisticas(progresso, n)} acertos="deepcut_dias_vencidos" />
          <Contagem />
        </section>
        <section className="painel dc-mapa" aria-label={t("deepcut_mapa")}>
          <p className="diario-kicker">{t("deepcut_mapa")}</p>
          <QuadraDeepCut arremessos={arremessosDe(respostas)} />
        </section>
        <RespostasDeepCut perguntas={desafio.perguntas} respostas={respostas} nomes={nomes} />
      </>
    );
  } else if (atual < 0) {
    corpo = (
      <section className="painel dc-comeco">
        <p>{t("deepcut_comeco")}</p>
        <button className="botao botao-principal" onClick={abrirProxima}>
          {t("deepcut_bola_ao_alto")}
        </button>
      </section>
    );
  } else {
    const ultima = atual === PERGUNTAS - 1;
    corpo = (
      <>
        <p className="dc-placar">
          {t("deepcut_placar", { pontos: somar(respostas) })}{" "}
          <span aria-hidden="true">{respostas.filter((r) => r.fim).map(quadradoDe).join("")}</span>
        </p>
        <PerguntaDeepCut
          key={atual}
          pergunta={desafio.perguntas[atual]}
          resposta={respostas[atual]}
          rotulo={t("deepcut_pergunta", { n: atual + 1, total: PERGUNTAS })}
          jogadores={jogadores}
          nomes={nomes}
          aoMudar={mudarAtual}
          indice={atual}
          anteriores={arremessosDe(respostas.slice(0, -1))}
          depois={
            <button
              className="botao botao-principal"
              onClick={() => (ultima ? guardar(respostas, true) : abrirProxima())}
            >
              {t(ultima ? "deepcut_ver_resultado" : "deepcut_proxima")}
            </button>
          }
        />
      </>
    );
  }
  return (
    <MolduraDiario jogo={JOGO} n={n} rodape={t("rodape_deepcut")}>
      {corpo}
    </MolduraDiario>
  );
}
