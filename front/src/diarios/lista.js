import { JOGO_ALVO } from "./alvo.js";
import { JOGO_CONECTAR, iconeDe } from "./conectar.js";
import { JOGO_CONEXOES } from "./conexoes.js";
import { JOGO_CONFRONTO } from "./confronto.js";
import { JOGO_DEEP_CUT } from "./deepCut.js";
import {
  carregarAlvo,
  carregarConectar,
  carregarIndice,
  carregarIndiceDaCarreira,
  carregarIndiceDoMaiorMenor,
  carregarIndiceDoConfronto,
  carregarIndiceDoTop100,
  carregarQuemFez,
} from "./dados.js";
import { JOGOS_DA_QUADRA } from "./quadra.js";
import { JOGO_RANKING, TAMANHO } from "./ranking.js";
import { JOGO_TOP100 } from "./top100.js";

// Fica fora das telas para a contagem do fim de cada jogo (o botão "próximo jogo diário") poder usar a lista sem
// importar as telas, que importam a contagem.
const QUEM_FEZ = "quem-fez";
const PALPITES = 6;

// Os jogos, na ordem em que aparecem. fim(r): o resultado de hoje, em poucas letras, ou null se ainda não terminou.
const quandoTermina = (texto) => (r) => (r.terminou ? texto(r) : null);
const porcentagem = quandoTermina((r) => `${r.nota}%`);
const palpites = (total) => quandoTermina((r) => `${r.acertou ? r.palpites.length : "X"}/${total}`);

export const JOGOS = [
  { jogo: QUEM_FEZ, texto: "quem_fez", fim: palpites(PALPITES) },
  { jogo: JOGO_CONFRONTO, texto: "confronto", fim: (r) => (r.resultado ? `${r.pontos}/100` : null) },
  { jogo: JOGO_TOP100, texto: "top100", fim: quandoTermina((r) => `${r.acertos.length}/${r.tamanho ?? 100}`) },
  { jogo: "carreira", texto: "carreira", fim: palpites(6) },
  { jogo: "maior-menor", texto: "mm", fim: quandoTermina((r) => `${r.respostas.filter(Boolean).length}/10`) },
  ...[...JOGOS_DA_QUADRA, JOGO_ALVO].map((jogo) => ({ jogo, texto: jogo, fim: porcentagem })),
  { jogo: JOGO_RANKING, texto: "ranking", fim: quandoTermina((r) => `${r.pontos}/${TAMANHO}`) },
  { jogo: JOGO_CONEXOES, texto: "conexoes", fim: quandoTermina((r) => `${r.achados}/4`) },
  { jogo: JOGO_CONECTAR, texto: "conectar", fim: quandoTermina((r) => (r.acertou ? iconeDe(r.aMais) : "X")) },
  { jogo: JOGO_DEEP_CUT, texto: JOGO_DEEP_CUT, fim: quandoTermina((r) => `${r.pontos} pts`) },
];

// O dia #1 de cada jogo: { jogo: data }.
export async function carregarInicios() {
  const inicios = await Promise.all([
    carregarQuemFez(),
    carregarIndiceDoConfronto(),
    carregarIndiceDoTop100(),
    carregarIndiceDaCarreira(),
    carregarIndiceDoMaiorMenor(),
    ...JOGOS_DA_QUADRA.map(carregarIndice),
    carregarAlvo(),
    carregarIndice(JOGO_RANKING),
    carregarIndice(JOGO_CONEXOES),
    carregarConectar(),
    carregarIndice(JOGO_DEEP_CUT),
  ]);
  return Object.fromEntries(JOGOS.map(({ jogo }, k) => [jogo, inicios[k].inicio]));
}

// Carregados uma vez só: a lista de jogos e a contagem de cada fim de jogo usam os mesmos inícios.
let inicios = null;
export function iniciosDosJogos() {
  inicios ??= carregarInicios().catch((e) => {
    inicios = null;
    throw e;
  });
  return inicios;
}
