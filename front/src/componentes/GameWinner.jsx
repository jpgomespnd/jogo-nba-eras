import { useTexto } from "../idioma.js";
import { Bola } from "./Logo.jsx";
import { Nome } from "./Nome.jsx";

// Quanto dura a comemoração da cesta da vitória no final narrado (o CSS usa o mesmo tempo).
export const DURACAO_GAME_WINNER = 2200;

function quem(cesta, t) {
  const jogador = <Nome>{cesta.jogador}</Nome>;
  return cesta.relogio === "0:00"
    ? t("game_winner_estouro", { jogador })
    : t("game_winner_quem", { jogador, tempo: cesta.relogio });
}

// Letreiro grande + a bola do logo voando até a cesta, por cima do final narrado. Some sozinho (quem monta tira).
// Com movimento reduzido, fica só o letreiro, parado.
export function ComemoracaoGameWinner({ cesta, lado }) {
  const t = useTexto();
  return (
    <div className={`game-winner lado-${lado}`}>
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
        <strong>{t("game_winner")}</strong>
        <span>{quem(cesta, t)}</span>
      </p>
    </div>
  );
}

// Selo do cartão do jogo; brilha uma vez quando o jogo foi simulado direto (sem o final narrado).
export function SeloGameWinner({ cesta, lado, brilhar }) {
  const t = useTexto();
  return (
    <span className={`selo-game-winner lado-${lado}${brilhar ? " brilhando" : ""}`} title={cesta.jogador}>
      {t("game_winner")}
    </span>
  );
}
