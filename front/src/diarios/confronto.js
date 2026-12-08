// Regras de pontuação do Confronto do Dia, usadas na tela do jogo e no cartão dos diários.

export const JOGO_CONFRONTO = "confronto";
export const PONTOS = { vencedor: 30, placar: 20, mvp: 20, jogos: 30 };

// Vitórias de cada lado na série (ou até o jogo `ate`, exclusivo).
export function vitorias(jogos, ate = jogos.length) {
  const feitos = jogos.slice(0, ate);
  return { a: feitos.filter((j) => j.pts_a > j.pts_b).length, b: feitos.filter((j) => j.pts_b > j.pts_a).length };
}

export const vencedorDoJogo = (jogo) => (jogo.pts_a > jogo.pts_b ? "a" : "b");

// Placares possíveis de uma série melhor de 7, do lado de A e do lado de B: { lado, jogos } (4-0 = 4 jogos).
export const PLACARES = ["a", "b"].flatMap((lado) => [4, 5, 6, 7].map((jogos) => ({ lado, jogos })));

export const textoDoPlacar = ({ jogos }) => `4-${jogos - 4}`;

// O que acertou e os pontos: vencedor 30, placar exato +20, MVP 20 e 30 divididos entre os jogos da série.
export function conferir(dia, palpite) {
  const { jogos, vencedor, mvp } = dia.serie;
  const certos = palpite.jogos.filter((p, i) => jogos[i] && p === vencedorDoJogo(jogos[i])).length;
  const acertos = {
    vencedor: palpite.serie.lado === vencedor,
    placar: palpite.serie.lado === vencedor && palpite.serie.jogos === jogos.length,
    mvp: palpite.mvp === mvp.id,
    jogos: certos,
  };
  const pontos =
    (acertos.vencedor ? PONTOS.vencedor : 0) +
    (acertos.placar ? PONTOS.placar : 0) +
    (acertos.mvp ? PONTOS.mvp : 0) +
    Math.round((PONTOS.jogos * certos) / jogos.length);
  return { acertos, pontos };
}

// Quadradinhos de cada jogo: verde no palpite certo, vermelho no errado.
export const quadradinhosDosJogos = (dia, palpite) =>
  palpite.jogos.map((p, i) => (p === vencedorDoJogo(dia.serie.jogos[i]) ? "🟩" : "🟥")).join("");
