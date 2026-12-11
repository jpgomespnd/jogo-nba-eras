// "How Close?": 5 jogadores cujos totais de carreira somem perto de um alvo. Os dados e o sorteio do dia vêm de
// scripts/diario_alvo.py; aqui ficam a nota e o sorteio do modo ilimitado, com as mesmas regras.

export const JOGO_ALVO = "alvo";
export const ESCOLHAS = 5;

// Nota mínima (de 0 a 100) para a bola cair, e a partir de qual ela cai "na mosca".
const NOTA_DA_CESTA = 85;
export const NOTA_NA_MOSCA = 98;

const FAIXA_DO_RANKING = [0.4, 0.9];
const LARGURA_DA_FAIXA = 0.1;

// O total do jogador na estatística, ou null se a NBA não registrava. totais: o conteúdo de totais.json.
export const totalDe = (totais, estatistica, id) =>
  totais.jogadores[id]?.[totais.estatisticas.indexOf(estatistica)] ?? null;

export function avaliar(totais, { estatistica, alvo }, escolhas) {
  const soma = escolhas.reduce((s, id) => s + totalDe(totais, estatistica, id), 0);
  // Para baixo, para 100 ser só de quem cravou.
  const nota = Math.max(0, Math.floor(100 - (100 * Math.abs(soma - alvo)) / alvo));
  return { soma, nota, acertou: nota >= NOTA_DA_CESTA };
}

// Modo ilimitado: uma estatística e um quinteto de jogadores conhecidos, cuja soma é o alvo.
export function sortearAlvo(totais) {
  const { estatisticas, conhecidos } = totais;
  const estatistica = estatisticas[Math.floor(Math.random() * estatisticas.length)];
  const ranking = conhecidos
    .map((id) => [id, totalDe(totais, estatistica, id)])
    .filter(([, total]) => total !== null)
    .sort((a, b) => a[1] - b[1]);
  const [de, ate] = FAIXA_DO_RANKING;
  const centro = de + Math.random() * (ate - de);
  const faixa = ranking.slice(
    Math.floor(ranking.length * (centro - LARGURA_DA_FAIXA)),
    Math.floor(ranking.length * (centro + LARGURA_DA_FAIXA)),
  );
  const quinteto = Array.from(
    { length: ESCOLHAS },
    () => faixa.splice(Math.floor(Math.random() * faixa.length), 1)[0],
  );
  return { estatistica, alvo: quinteto.reduce((s, [, total]) => s + total, 0), exemplo: quinteto.map(([id]) => id) };
}
