// Regras do Top 100, usadas na tela do jogo e no cartão dos diários.

export const JOGO_TOP100 = "top100";
export const ERROS = 3;

// Pontos = posição: o #87 vale 87 e o #1 vale 1, então quem lembra os nomes menos óbvios ganha mais.
export function pontuar(lista, acertos) {
  const posicao = new Map(lista.map(([id], i) => [id, i + 1]));
  return acertos.reduce((soma, id) => soma + (posicao.get(id) ?? 0), 0);
}

// Tamanhos que quem joga pode escolher nas listas de franquia.
export const TAMANHOS = [10, 25, 50, 100];

// Tamanho da lista do dia: as da liga têm sempre 100; nas de franquia, o escolhido (null antes da escolha).
export const tamanhoDoDia = (dia, estado) => (dia.tipo === "franquia" ? (estado.tamanho ?? (estado.terminou ? 100 : null)) : 100);

export const VAZIO_TOP100 = { acertos: [], erros: [], terminou: false };
