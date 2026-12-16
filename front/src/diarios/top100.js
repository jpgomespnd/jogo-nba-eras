// Regras do Top 100, usadas na tela do jogo e no cartão dos diários.

export const JOGO_TOP100 = "top100";
export const ERROS = 3;

// Pontos = posição: o #87 vale 87 e o #1 vale 1, então quem lembra os nomes menos óbvios ganha mais.
export function pontuar(lista, acertos) {
  const posicao = new Map(lista.map(([id], i) => [id, i + 1]));
  return acertos.reduce((soma, id) => soma + (posicao.get(id) ?? 0), 0);
}

// Tamanhos que quem joga pode escolher, em todas as listas.
export const TAMANHOS = [10, 25, 50, 100];

// Tamanho da lista do dia: o escolhido (null antes da escolha). Até dezembro de 2026 as listas da liga eram sempre
// top 100 e não guardavam o tamanho: quem já tinha começado uma delas continua no 100.
export const tamanhoDoDia = (estado) =>
  estado.tamanho ?? (estado.terminou || estado.acertos.length || estado.erros.length ? 100 : null);

export const VAZIO_TOP100 = { acertos: [], erros: [], terminou: false };
