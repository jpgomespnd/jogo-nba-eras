import { lerProgresso, salvarProgresso } from "./base.js";

// Regras do Confronto do Dia, usadas na tela do jogo, no cartão dos diários e no App (que guarda o resultado
// quando a série do dia termina no simulador).

export const JOGO_CONFRONTO = "confronto";
export const PONTOS = { vencedor: 40, placar: 30, mvp: 30 };

// Placares possíveis de uma série melhor de 7, do lado de A e do lado de B: { lado, jogos } (4-0 = 4 jogos).
export const PLACARES = ["a", "b"].flatMap((lado) => [4, 5, 6, 7].map((jogos) => ({ lado, jogos })));

export const textoDoPlacar = ({ jogos }) => `4-${jogos - 4}`;

// O que acertou e os pontos: vencedor 40, placar exato +30 e MVP 30.
// resultado: { lado, jogos, mvp: { nome, ... } }, da série que o simulador jogou.
export function conferir(palpite, resultado, nomeDoMvp) {
  const vencedor = palpite.serie.lado === resultado.lado;
  const acertos = {
    vencedor,
    placar: vencedor && palpite.serie.jogos === resultado.jogos,
    mvp: nomeDoMvp === resultado.mvp.nome,
  };
  const pontos = Object.entries(acertos).reduce((soma, [item, ok]) => soma + (ok ? PONTOS[item] : 0), 0);
  return { acertos, pontos };
}

// A série do simulador no formato do resultado: { lado, jogos, mvp: { nome, pts, reb, ast } }.
export function resultadoDaSerie({ vencedor, jogos, mvp }) {
  return {
    lado: vencedor,
    jogos: jogos.length,
    mvp: { nome: mvp.jogador, pts: mvp.pontos, reb: mvp.rebotes, ast: mvp.assistencias },
  };
}

// Chamado quando a série do dia termina no simulador: guarda o resultado e os pontos do dia n.
export function registrarSerie(n, serie) {
  const progresso = lerProgresso(JOGO_CONFRONTO);
  const palpite = progresso[n];
  if (!palpite?.serie || palpite.resultado) return;
  const resultado = resultadoDaSerie(serie);
  const { acertos, pontos } = conferir(palpite, resultado, palpite.nomeDoMvp);
  progresso[n] = { ...palpite, resultado, terminou: true, acertou: acertos.vencedor, pontos };
  salvarProgresso(JOGO_CONFRONTO, progresso);
}
