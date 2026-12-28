import { useEffect, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { useIdioma, useTexto } from "../idioma.js";
import BuscaJogador from "./BuscaJogador.jsx";
import { CHUTES, chutar, faltam, NIVEIS, SEGUNDOS } from "./deepCut.js";
import QuadraDeepCut from "./QuadraDeepCut.jsx";

// Uma pergunta: o texto, o relógio de 24 segundos e a busca; no fim, onde caiu o arremesso.
// resposta: { inicio, chutes, acerto, nivel, fim } (deepCut.js). aoMudar recebe a resposta nova. depois: o botão
// que aparece quando a pergunta acaba (próxima pergunta, ver resultado...). indice: a posição da pergunta no dia (muda o
// ângulo do arremesso na quadra); anteriores: os arremessos das perguntas já fechadas, marcados no chão.
export default function PerguntaDeepCut({ pergunta, resposta, rotulo, jogadores, nomes, aoMudar, depois, indice = 2, anteriores = [] }) {
  const t = useTexto();
  const idioma = useIdioma();
  const [agora, setAgora] = useState(Date.now);
  const restante = faltam(resposta, agora);

  // O relógio anda enquanto a pergunta está aberta; zerou, a pergunta fecha sem pontos (tijolo).
  useEffect(() => {
    if (resposta.fim) return;
    if (restante <= 0) {
      aoMudar({ ...resposta, fim: true });
      return;
    }
    const tique = setTimeout(() => setAgora(Date.now()), 200);
    return () => clearTimeout(tique);
  }, [resposta, restante, aoMudar]);

  const texto = idioma === "pt" ? pergunta.pt : pergunta.en;
  return (
    <section className="painel dc-pergunta" aria-live="polite">
      <p className="diario-kicker">{rotulo}</p>
      <h2 className="dc-texto">{texto}</h2>
      <p className="dc-sub">{t(pergunta.regular ? "deepcut_desde_regular" : "deepcut_desde")}</p>
      {!resposta.fim ? (
        <>
          <div
            className={`dc-relogio ${restante <= 5 ? "acabando" : ""}`}
            role="timer"
            aria-label={t("deepcut_relogio", { n: Math.ceil(restante) })}
          >
            <span className="dc-led placar-numero">{String(Math.ceil(restante)).padStart(2, "0")}</span>
            <span className="dc-barra" aria-hidden="true">
              <span style={{ width: `${(restante / SEGUNDOS) * 100}%` }} />
            </span>
          </div>
          <BuscaJogador
            jogadores={jogadores}
            ignorar={resposta.chutes}
            aoEscolher={(id) => aoMudar(chutar(pergunta, resposta, id))}
          />
          <p className="dc-chutes">
            {t("deepcut_chutes", { n: CHUTES - resposta.chutes.length })}
            {resposta.chutes.map((id) => (
              <span key={id} className="dc-errado" translate="no">
                <span aria-hidden="true">✗</span> {nomes.get(id)}
              </span>
            ))}
          </p>
          <QuadraDeepCut arremessos={anteriores} erros={resposta.chutes.length} />
        </>
      ) : (
        <div className="dc-fim">
          <QuadraDeepCut
            arremessos={[...anteriores, { nivel: resposta.nivel, pergunta: indice }]}
            voa={anteriores.length}
            aceso={resposta.nivel}
          />
          {resposta.acerto !== null ? (
            <p className="dc-acerto">
              <FotoDoJogador id={resposta.acerto} nome={nomes.get(resposta.acerto)} tamanho={44} />
              <span>
                <strong translate="no">{nomes.get(resposta.acerto)}</strong>
                <span className="dc-nivel-grande">
                  {t(`deepcut_nivel_${NIVEIS[resposta.nivel].chave}`)} +{NIVEIS[resposta.nivel].pontos}
                </span>
              </span>
            </p>
          ) : (
            <p className="dc-nivel-grande dc-tijolo">{t("deepcut_tijolo")}</p>
          )}
          {depois}
        </div>
      )}
    </section>
  );
}
