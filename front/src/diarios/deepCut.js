// Regras do "Deep Cut": qualquer resposta certa vale, e quanto menos conhecido o jogador, mais longe o arremesso.
// As perguntas e o nível de cada resposta vêm prontos de scripts/diario_deep_cut.py.

export const JOGO_DEEP_CUT = "deepcut";
export const PERGUNTAS = 5;
export const SEGUNDOS = 24;
export const CHUTES = 5;
// O dia conta como vencido (para a sequência) com pelo menos estes pontos.
export const PONTOS_PARA_VENCER = 100;

// Do arremesso mais curto (o jogador mais famoso da lista) ao mais longo (o menos conhecido de todos).
export const NIVEIS = [
  { chave: "bandeja", pontos: 10, quadrado: "🟩" },
  { chave: "lance", pontos: 25, quadrado: "🟨" },
  { chave: "tres", pontos: 45, quadrado: "🟧" },
  { chave: "logo", pontos: 70, quadrado: "🟥" },
  { chave: "deep", pontos: 100, quadrado: "🟪" },
];
export const TIJOLO = "⬛";

// Uma pergunta respondida: { inicio (ms), chutes: [ids errados], acerto: id ou null, nivel: 0 a 4 ou null, fim }.
export const PERGUNTA_NOVA = (agora = Date.now()) => ({ inicio: agora, chutes: [], acerto: null, nivel: null, fim: false });

// O nível do jogador nesta pergunta, ou null se ele não é uma resposta certa.
export function nivelDe(pergunta, id) {
  const achado = pergunta.respostas.find(([i]) => i === id);
  return achado ? achado[1] : null;
}

export const pontosDe = (resposta) => (resposta?.nivel === null || resposta?.nivel === undefined ? 0 : NIVEIS[resposta.nivel].pontos);

export const somar = (respostas) => respostas.reduce((soma, r) => soma + pontosDe(r), 0);

export const quadradoDe = (resposta) => (resposta.nivel === null ? TIJOLO : NIVEIS[resposta.nivel].quadrado);

// Segundos que faltam no relógio desta pergunta (o relógio corre mesmo com a página fechada).
export const faltam = (resposta, agora = Date.now()) => Math.max(0, SEGUNDOS - (agora - resposta.inicio) / 1000);

// Chutar: certo fecha a pergunta com o nível do jogador; errado gasta um chute (o 5º errado também fecha).
export function chutar(pergunta, resposta, id) {
  const nivel = nivelDe(pergunta, id);
  if (nivel !== null) return { ...resposta, acerto: id, nivel, fim: true };
  const chutes = [...resposta.chutes, id];
  return { ...resposta, chutes, fim: chutes.length >= CHUTES };
}
