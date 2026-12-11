// "What Connects Them?": 16 jogadores, 4 grupos de 4 com algo em comum. Os desafios, os do dia e os do ilimitado, vêm
// de scripts/diario_conexoes.py.

export const JOGO_CONEXOES = "conexoes";
export const POR_GRUPO = 4;
export const CHANCES = 4;

const CORES = ["🟨", "🟩", "🟦", "🟪"];

// O grupo (de 0 a 3) de cada jogador: { id: grupo }.
const grupoDeCada = (grupos) => Object.fromEntries(grupos.flatMap((g, k) => g.jogadores.map((id) => [id, k])));

// palpites: [[4 ids]]. achados: os grupos já descobertos, na ordem; falta1: o último palpite errou por um só.
export function avaliar(grupos, palpites) {
  const grupoDe = grupoDeCada(grupos);
  const achados = [];
  let erros = 0;
  let falta1 = false;
  for (const palpite of palpites) {
    const contagem = [0, 0, 0, 0];
    for (const id of palpite) contagem[grupoDe[id]] += 1;
    const certo = contagem.indexOf(POR_GRUPO);
    if (certo >= 0) achados.push(certo);
    else erros += 1;
    falta1 = contagem.includes(POR_GRUPO - 1);
  }
  const acertou = achados.length === grupos.length;
  return { achados, erros, falta1, acertou, terminou: acertou || erros >= CHANCES };
}

const chave = (palpite) => [...palpite].sort((a, b) => a - b).join();

export const jaTentou = (palpites, palpite) => palpites.some((p) => chave(p) === chave(palpite));

// Uma linha por palpite, com a cor do grupo de cada jogador.
export function quadrados(grupos, palpites) {
  const grupoDe = grupoDeCada(grupos);
  return palpites.map((palpite) => palpite.map((id) => CORES[grupoDe[id]]).join(""));
}

export function embaralhar(lista) {
  const nova = [...lista];
  for (let i = nova.length - 1; i > 0; i -= 1) {
    const k = Math.floor(Math.random() * (i + 1));
    [nova[i], nova[k]] = [nova[k], nova[i]];
  }
  return nova;
}
