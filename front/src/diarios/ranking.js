// "Where Does He Rank?": pôr 10 jogadores em ordem, um de cada vez. Os desafios do dia vêm de
// scripts/diario_ranking.py; aqui ficam os pontos e o sorteio do modo ilimitado.

export const JOGO_RANKING = "ranking";
export const TAMANHO = 10;

// O dia conta como vencido (para a sequência) com pelo menos 6 pontos em 10.
const PONTOS_PARA_VENCER = 6;

const ESTATISTICAS = ["pts", "reb", "ast", "fg3m", "pts_pj", "reb_pj", "ast_pj", "stl_pj", "blk_pj"];

// Os índices dos jogadores do desafio do maior número para o menor.
export const ordemCerta = ({ jogadores }) =>
  jogadores.map((_, k) => k).sort((a, b) => jogadores[b].valor - jogadores[a].valor);

// lugares[k]: a posição (de 0 a 9) dada ao jogador k. Vale 1 ponto na posição certa ou numa vizinha.
// certos[k]: ganhou o ponto; exatos[k]: acertou a posição em cheio (verde; a vizinha fica amarela).
export function avaliar(desafio, lugares) {
  const ordem = ordemCerta(desafio);
  const distancia = lugares.map((lugar, k) => Math.abs(ordem.indexOf(k) - lugar));
  const certos = distancia.map((d) => d <= 1);
  const exatos = distancia.map((d) => d === 0);
  const pontos = certos.filter(Boolean).length;
  return { ordem, certos, exatos, pontos, acertou: pontos >= PONTOS_PARA_VENCER };
}

// "certo" (posição exata), "quase" (uma posição de diferença, também vale o ponto) ou "errado".
export const situacao = ({ certos, exatos }, k) => (exatos[k] ? "certo" : certos[k] ? "quase" : "errado");

// Modo ilimitado: uma estatística e 10 jogadores conhecidos (os que têm geração), com números diferentes.
export function sortearRanking(jogadores) {
  const estatistica = ESTATISTICAS[Math.floor(Math.random() * ESTATISTICAS.length)];
  const livres = jogadores.filter((j) => "geracao" in j && estatistica in j.numeros);
  const escolhidos = [];
  while (escolhidos.length < TAMANHO) {
    const [{ numeros, ...perfil }] = livres.splice(Math.floor(Math.random() * livres.length), 1);
    const valor = numeros[estatistica];
    if (!escolhidos.some((j) => j.valor === valor)) escolhidos.push({ ...perfil, valor });
  }
  return { estatistica, jogadores: escolhidos };
}
