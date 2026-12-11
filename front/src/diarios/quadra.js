// Os dois jogos da quadra: "Which Way?" (caminho: somar o máximo) e "Can You Nail It?" (cravar: acertar um alvo).
// As regras do sorteio são as mesmas de scripts/diario_quadra.py, que gera os desafios diários.

export const JOGOS_DA_QUADRA = ["caminho", "cravar"];

export const LINHAS = 5;
export const COLUNAS = 4;

// Nota mínima (de 0 a 100) para a bola cair: a cesta mantém a sequência.
const NOTA_DA_CESTA = 85;

const ESTATISTICAS = ["pts", "reb", "ast", "fg3m", "pts_pj", "reb_pj", "ast_pj", "stl_pj", "blk_pj"];
const DIFERENCA_MINIMA = 1.5;
const MARGEM_DO_ALVO = 0.1;
const TENTATIVAS = 500;

// As médias têm 1 casa: somar decimais sem arredondar deixaria sobras como 24.599999.
const arredondar = (x) => Math.round(x * 10) / 10;

export const aoAlcance = (de, para) => Math.abs(de - para) <= 1;

// O caminho com o jogador da coluna c na linha l. Trocar alguém do meio mantém o resto, se o passe ainda chegar.
export function trocar(caminho, l, c) {
  const depois = caminho.slice(l + 1);
  return [...caminho.slice(0, l), c, ...(depois.length && aoAlcance(c, depois[0]) ? depois : [])];
}

// Todos os caminhos da defesa até a cesta: uma coluna por linha.
let CAMINHOS = Array.from({ length: COLUNAS }, (_, c) => [c]);
for (let l = 1; l < LINHAS; l += 1) {
  CAMINHOS = CAMINHOS.flatMap((p) =>
    Array.from({ length: COLUNAS }, (_, c) => c)
      .filter((c) => aoAlcance(p.at(-1), c))
      .map((c) => [...p, c]),
  );
}

export const somar = (desafio, caminho) =>
  arredondar(caminho.reduce((soma, c, l) => soma + desafio.linhas[l][c].valor, 0));

// O caminho perfeito: o de maior soma ou, no cravar, um que dá exatamente o alvo.
export function caminhoPerfeito(jogo, desafio) {
  const distancia = (p) => (jogo === "cravar" ? Math.abs(somar(desafio, p) - desafio.alvo) : -somar(desafio, p));
  return CAMINHOS.reduce((melhor, p) => (distancia(p) < distancia(melhor) ? p : melhor));
}

// { soma, meta, nota, acertou, perfeito } de um caminho completo.
export function avaliar(jogo, desafio, caminho) {
  const soma = somar(desafio, caminho);
  const meta = jogo === "cravar" ? desafio.alvo : somar(desafio, caminhoPerfeito(jogo, desafio));
  const bruta = jogo === "cravar" ? 100 - (100 * Math.abs(soma - meta)) / meta : (100 * soma) / meta;
  const perfeito = soma === meta;
  // Para baixo, para 100 ser só de quem foi perfeito.
  const nota = perfeito ? 100 : Math.max(0, Math.min(99, Math.floor(bruta + 1e-9)));
  return { soma, meta, nota, acertou: nota >= NOTA_DA_CESTA, perfeito };
}

const aleatorio = (n) => Math.floor(Math.random() * n);

function amostra(lista, quantos) {
  const resto = [...lista];
  return Array.from({ length: quantos }, () => resto.splice(aleatorio(resto.length), 1)[0]);
}

// Quem escolhe sempre o maior número ao alcance, sem olhar o que vem depois.
function somaGulosa(desafio) {
  const caminho = [];
  for (const linha of desafio.linhas) {
    const opcoes = linha.map((_, c) => c).filter((c) => !caminho.length || aoAlcance(caminho.at(-1), c));
    caminho.push(opcoes.reduce((m, c) => (linha[c].valor > linha[m].valor ? c : m)));
  }
  return somar(desafio, caminho);
}

// Modo ilimitado: uma quadra sorteada na hora, com os jogadores que têm geração (os mais conhecidos).
export function sortearQuadra(jogo, jogadores) {
  let desafio;
  for (let i = 0; i < TENTATIVAS; i += 1) {
    const estatistica = ESTATISTICAS[aleatorio(ESTATISTICAS.length)];
    const linhas = Array.from({ length: LINHAS }, (_, g) =>
      amostra(
        jogadores.filter((j) => j.geracao === g && estatistica in j.numeros),
        COLUNAS,
      ).map(({ numeros, ...perfil }) => ({ ...perfil, valor: numeros[estatistica] })),
    );
    desafio = { estatistica, linhas };
    const somas = CAMINHOS.map((p) => somar(desafio, p));
    const pior = Math.min(...somas);
    const melhor = Math.max(...somas);
    if (jogo === "cravar") {
      const folga = (melhor - pior) * MARGEM_DO_ALVO;
      const ponto = pior + folga + Math.random() * (melhor - pior - 2 * folga);
      desafio.alvo = somas.reduce((m, s) => (Math.abs(s - ponto) < Math.abs(m - ponto) ? s : m));
    }
    const fazDiferenca = pior > 0 && melhor / pior >= DIFERENCA_MINIMA;
    if (fazDiferenca && (jogo === "cravar" || somaGulosa(desafio) < melhor)) break;
  }
  return desafio;
}
