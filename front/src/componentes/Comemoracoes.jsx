import { useTexto } from "../idioma.js";
import { Bola } from "./Logo.jsx";
import { Nome } from "./Nome.jsx";

function quem(cesta, t) {
  const jogador = <Nome>{cesta.jogador}</Nome>;
  return cesta.relogio === "0:00"
    ? t("cesta_no_estouro", { jogador })
    : t("cesta_quem", { jogador, tempo: cesta.relogio });
}

// Letreiro grande + a bola do logo voando até a cesta, por cima do final narrado. Some sozinho (quem monta tira).
// tipo: "game_winner" (vira no estouro), "clutch" (vira no último minuto) ou "empate" (empata no estouro).
// Com movimento reduzido, fica só o letreiro, parado.
export function ComemoracaoCesta({ tipo, cesta, lado }) {
  const t = useTexto();
  return (
    <div className={`game-winner lado-${lado} comemoracao-${tipo}`}>
      <div className="game-winner-quadra" aria-hidden="true">
        <div className="game-winner-voo">
          <div className="game-winner-arco">
            <Bola className="game-winner-bola" />
          </div>
        </div>
        <svg className="game-winner-aro" viewBox="0 0 64 44" focusable="false">
          <path d="M8 6 L16 40 M22 6 L26 40 M32 6 V40 M42 6 L38 40 M56 6 L48 40 M12 22 H52" className="rede" />
          <path d="M4 5 H60" className="aro" />
        </svg>
      </div>
      <p className="game-winner-letreiro" role="status">
        <strong>{t(`letreiro_${tipo}`)}</strong>
        <span>{quem(cesta, t)}</span>
      </p>
    </div>
  );
}

// Ida para a prorrogação: o relógio do placar zera e volta a 5:00. Com movimento reduzido, fica o 5:00 parado.
export function ComemoracaoProrrogacao({ numero }) {
  const t = useTexto();
  return (
    <div className="prorrogacao-anuncio">
      <p className="prorrogacao-letreiro" role="status">
        <span className="prorrogacao-relogio placar-numero" aria-hidden="true">
          <span className="relogio-zero">0:00</span>
          <span className="relogio-cinco">5:00</span>
        </span>
        <strong>{numero === 1 ? t("letreiro_prorrogacao") : t("letreiro_prorrogacoes", { n: numero })}</strong>
      </p>
    </div>
  );
}

// Confete nas cores do time: posição, atraso e giro de cada papel saem do índice, para não mudar a cada render.
const CONFETES = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 37) % 100,
  atraso: ((i * 7) % 10) * 60,
  giro: ((i * 53) % 360) - 180,
  cor: i % 3,
}));

// Fim da série: o time vencedor ganha o letreiro, o placar da série e uma chuva de confete. Some sozinho.
export function ComemoracaoSerie({ time, lado, placar }) {
  const t = useTexto();
  return (
    <div className={`serie-campeao lado-${lado}`}>
      <div className="confetes" aria-hidden="true">
        {CONFETES.map((c, i) => (
          <span
            key={i}
            className={`confete confete-${c.cor}`}
            style={{ "--x": `${c.x}%`, "--atraso": `${c.atraso}ms`, "--giro": `${c.giro}deg`, "--deriva": `${c.giro / 3}px` }}
          />
        ))}
      </div>
      <p className="serie-campeao-letreiro" role="status">
        <span className="serie-campeao-nome">
          <Nome>{time.nome}</Nome>
        </span>
        <strong>{t("letreiro_serie")}</strong>
        <span className="placar-numero serie-campeao-placar">{placar}</span>
      </p>
    </div>
  );
}

// Selo do cartão do jogo ("Game winner" ou "Clutch"); brilha uma vez quando o jogo foi simulado direto.
export function SeloCesta({ cesta, lado, brilhar }) {
  const t = useTexto();
  return (
    <span className={`selo-game-winner lado-${lado}${brilhar ? " brilhando" : ""}`} title={cesta.jogador}>
      {t(`selo_${cesta.tipo}`)}
    </span>
  );
}
