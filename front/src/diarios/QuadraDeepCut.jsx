import { useEffect, useState } from "react";
import { useTexto } from "../idioma.js";
import { NIVEIS } from "./deepCut.js";

// A quadra do Deep Cut vista de cima, com o aro no alto: cada distância é um anel em volta do aro, da bandeja
// (perto) ao Deep Cut (do outro lado do meio da quadra). Quanto menos conhecido o jogador, mais longe o arremesso.

const LARGURA = 600;
const ALTURA = 400;
const ARO = { x: 300, y: 34 };
// Borda externa dos três anéis em volta do aro (bandeja, lance livre e bola de 3). Depois deles, até o meio da quadra,
// é o logo; do outro lado do meio da quadra, o Deep Cut.
const RAIOS = [90, 170, 250];
const MEIO_DA_QUADRA = 354;
// Onde a bola sai em cada anel, a partir do aro.
const DISTANCIAS = [58, 132, 214];
// Cada pergunta arremessa de um lugar, para os cinco pontos do mapa não caírem um em cima do outro nem no rótulo
// (que fica no meio). Perto do aro, um ângulo; no logo e no Deep Cut, que são faixas retas, um desvio para o lado.
const ANGULOS = [-58, -34, 34, 58, 74];
const DESVIOS = [-210, -125, 125, 210, 80];
// Altura do rótulo de cada nível (no meio da sua faixa, na linha do aro).
const ROTULOS = [ARO.y + 76, ARO.y + 152, ARO.y + 214, ARO.y + 287, (MEIO_DA_QUADRA + ALTURA) / 2 + 5];

// Ponto do arremesso: nivel 0 a 4, ou null para tijolo (sai da linha de 3 e não cai).
function pontoDoArremesso(nivel, pergunta) {
  const k = pergunta % ANGULOS.length;
  if (nivel === 3) return { x: ARO.x + DESVIOS[k], y: ROTULOS[3] - 4 };
  if (nivel === 4) return { x: ARO.x + DESVIOS[k], y: ROTULOS[4] - 4 };
  const angulo = (ANGULOS[k] * Math.PI) / 180;
  const r = nivel === null ? DISTANCIAS[2] : DISTANCIAS[nivel];
  return { x: ARO.x + r * Math.sin(angulo), y: ARO.y + r * Math.cos(angulo) };
}

const semMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Posição da bola ao longo do voo: uma parábola do ponto do arremesso até o aro, e no tijolo ela bate no aro e
// espirra para o lado.
function posicaoNoVoo(inicio, t, tijolo) {
  const fimDoVoo = tijolo ? Math.min(t / 0.75, 1) : t;
  const alto = { x: (inicio.x + ARO.x) / 2, y: Math.min(inicio.y, ARO.y) - 60 - (inicio.y - ARO.y) * 0.25 };
  const u = 1 - fimDoVoo;
  let x = u * u * inicio.x + 2 * u * fimDoVoo * alto.x + fimDoVoo * fimDoVoo * ARO.x;
  let y = u * u * inicio.y + 2 * u * fimDoVoo * alto.y + fimDoVoo * fimDoVoo * ARO.y;
  const escala = 1 + Math.sin(fimDoVoo * Math.PI) * 0.6;
  if (tijolo && t > 0.75) {
    const v = (t - 0.75) / 0.25;
    x += v * 70 * (inicio.x >= ARO.x ? -1 : 1);
    y += v * 40 - Math.sin(v * Math.PI) * 30;
  }
  return { x, y, escala };
}

function useVoo(ligado) {
  const [t, setT] = useState(() => (ligado && !semMovimento() ? 0 : 1));
  useEffect(() => {
    if (!ligado || semMovimento()) return;
    let quadro;
    const comeco = performance.now();
    const passo = (agora) => {
      const novo = Math.min((agora - comeco) / 1000, 1);
      setT(novo);
      if (novo < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [ligado]);
  return t;
}

// arremessos: [{ nivel (0 a 4 ou null), pergunta (índice) }]. voa: índice do arremesso que sai voando até o aro
// (os outros ficam marcados no chão). aceso: o anel que fica laranja. erros: quantos chutes errados (o aro treme
// a cada um).
export default function QuadraDeepCut({ arremessos = [], voa = null, aceso = null, erros = 0 }) {
  const t = useTexto();
  const voando = voa !== null ? arremessos[voa] : null;
  const progresso = useVoo(voando !== null);
  const caiu = progresso >= 1;
  // O nível acende quando a bola cai (ou logo, se não há voo).
  const acende = (nivel) => (nivel === aceso && (caiu || voa === null) ? "aceso" : "");

  return (
    <svg
      className="dc-campo"
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      role="img"
      aria-label={t("deepcut_distancias")}
    >
      <defs>
        <clipPath id="dc-recorte">
          <rect width={LARGURA} height={ALTURA} />
        </clipPath>
      </defs>
      <rect className="dc-piso" width={LARGURA} height={ALTURA} />
      <g clipPath="url(#dc-recorte)">
        <rect className={`dc-anel dc-anel-3 ${acende(3)}`} width={LARGURA} height={MEIO_DA_QUADRA} />
        <rect className={`dc-anel dc-anel-4 ${acende(4)}`} y={MEIO_DA_QUADRA} width={LARGURA} height={ALTURA - MEIO_DA_QUADRA} />
        {[2, 1, 0].map((nivel) => (
          <circle key={nivel} className={`dc-anel dc-anel-${nivel} ${acende(nivel)}`} cx={ARO.x} cy={ARO.y} r={RAIOS[nivel]} />
        ))}
        {/* Linhas da quadra por cima dos anéis: garrafão, lance livre, linha de 3 e meio da quadra. */}
        <g className="dc-linhas">
          <rect x={ARO.x - 80} y="0" width="160" height="150" />
          <circle cx={ARO.x} cy="150" r="60" />
          <path d={`M${ARO.x - 220} 0 V60 A220 220 0 0 0 ${ARO.x + 220} 60 V0`} />
          <line x1="0" y1={MEIO_DA_QUADRA} x2={LARGURA} y2={MEIO_DA_QUADRA} />
          <circle cx={ARO.x} cy={MEIO_DA_QUADRA} r="60" />
          <rect x="1" y="1" width={LARGURA - 2} height={ALTURA - 2} />
        </g>
      </g>
      <g className="dc-rotulos" aria-hidden="true">
        {NIVEIS.map((n, k) => (
          <text key={n.chave} className={acende(k)} x={ARO.x} y={ROTULOS[k]}>
            {t(`deepcut_nivel_${n.chave}`)} +{n.pontos}
          </text>
        ))}
      </g>
      <g className={`dc-aro ${erros ? "treme" : ""}`} key={`aro-${erros}`}>
        <line x1={ARO.x - 24} y1={ARO.y - 14} x2={ARO.x + 24} y2={ARO.y - 14} />
        <circle cx={ARO.x} cy={ARO.y} r="11" />
      </g>
      {arremessos.map((a, k) => {
        const p = pontoDoArremesso(a.nivel, a.pergunta);
        if (k === voa) return <circle key={k} className="dc-marca-saida" cx={p.x} cy={p.y} r="6" />;
        return a.nivel === null ? (
          <g key={k} className="dc-marca tijolo">
            <path d={`M${p.x - 9} ${p.y - 9} l18 18 M${p.x + 9} ${p.y - 9} l-18 18`} />
          </g>
        ) : (
          <g key={k} className="dc-marca">
            <circle cx={p.x} cy={p.y} r="15" />
            <text x={p.x} y={p.y + 6}>
              {a.pergunta + 1}
            </text>
          </g>
        );
      })}
      {voando &&
        (() => {
          const inicio = pontoDoArremesso(voando.nivel, voando.pergunta);
          const { x, y, escala } = posicaoNoVoo(inicio, progresso, voando.nivel === null);
          return (
            <g className="dc-bola" transform={`translate(${x} ${y}) scale(${escala})`}>
              <circle r="11" />
              <path d="M-11 0 H11 M0 -11 V11 M-8 -8 Q0 0 -8 8 M8 -8 Q0 0 8 8" />
            </g>
          );
        })()}
    </svg>
  );
}
