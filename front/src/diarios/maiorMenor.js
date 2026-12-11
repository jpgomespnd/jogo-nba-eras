import { numero } from "../formato.js";

export const JOGO_MAIOR_MENOR = "maior-menor";

// O dia conta como vencido (para a sequência) com pelo menos 6 acertos em 10.
export const ACERTOS_PARA_VENCER = 6;

export const VAZIO_MAIOR_MENOR = { respostas: [], terminou: false };

// Depois do palpite, quanto tempo o número fica revelado antes de a próxima rodada entrar sozinha.
export const PAUSA_ENTRE_RODADAS = 1800;

// Como cada estatística aparece: totais inteiros, médias com 1 casa, percentuais com "%".
export function mostrar(estatistica, valor) {
  if (estatistica.endsWith("_pct")) return `${numero(valor, 1)}%`;
  if (estatistica.endsWith("_pj")) return numero(valor, 1);
  return numero(valor);
}
