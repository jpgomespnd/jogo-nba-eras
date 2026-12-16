// "Where Does He Rank?": pôr 10 jogadores em ordem, um de cada vez. Os desafios do dia vêm de
// scripts/diario_ranking.py; aqui ficam os pontos e o sorteio do modo ilimitado.

export const JOGO_RANKING = "ranking";
export const TAMANHO = 10;

// O dia conta como vencido (para a sequência) com pelo menos 5 pontos em 10 (só posições exatas pontuam).
const PONTOS_PARA_VENCER = 5;

const ESTATISTICAS = ["pts", "reb", "ast", "fg3m", "pts_pj", "reb_pj", "ast_pj", "stl_pj", "blk_pj"];

// Os índices dos jogadores do desafio do maior número para o menor.
export const ordemCerta = ({ jogadores }) =>
  jogadores.map((_, k) => k).sort((a, b) => jogadores[b].valor - jogadores[a].valor);

// lugares[k]: a posição (de 0 a 9) dada ao jogador k. Só a posição exata vale 1 ponto; a vizinha fica amarela na
// tela, mas não pontua.
export function avaliar(desafio, lugares) {
  const ordem = ordemCerta(desafio);
  const distancia = lugares.map((lugar, k) => Math.abs(ordem.indexOf(k) - lugar));
  const pontos = distancia.filter((d) => d === 0).length;
  return { ordem, distancia, pontos, acertou: pontos >= PONTOS_PARA_VENCER };
}

// "certo" (posição exata, 1 ponto), "quase" (uma posição de diferença, sem ponto) ou "errado".
export const situacao = ({ distancia }, k) => (distancia[k] === 0 ? "certo" : distancia[k] === 1 ? "quase" : "errado");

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
