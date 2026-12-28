import { montarCompanheiros } from "./conectar.js";

// Os desafios e a lista de jogadores vêm de scripts/diarios.py. São carregados só quando alguém abre os diários
// (o Vite separa cada JSON num arquivo próprio), para não pesar no simulador.
let pedido = null;
let pedidoDeJogadores = null;

// Todos os jogadores da história, para a busca: [id, nome, primeira temporada, última temporada].
export function carregarJogadores() {
  pedidoDeJogadores ??= import("./dados/jogadores.json")
    .then((m) => m.default)
    .catch((erro) => {
      pedidoDeJogadores = null;
      throw erro;
    });
  return pedidoDeJogadores;
}

export function carregarQuemFez() {
  pedido ??= Promise.all([import("./dados/quem-fez.json"), carregarJogadores()])
    .then(([desafios, jogadores]) => ({ ...desafios.default, jogadores }))
    .catch((erro) => {
      pedido = null;
      throw erro;
    });
  return pedido;
}

// Confronto do Dia (de scripts/diario_confronto.py): o índice diz o dia #1; cada dia é um arquivo próprio,
// baixado só quando alguém abre aquele dia.
const DIAS_DO_CONFRONTO = import.meta.glob("./dados/confronto/*.json", { import: "default" });
let indiceDoConfronto = null;

export function carregarIndiceDoConfronto() {
  indiceDoConfronto ??= import("./dados/confronto.json")
    .then((m) => m.default)
    .catch((erro) => {
      indiceDoConfronto = null;
      throw erro;
    });
  return indiceDoConfronto;
}

// O confronto do dia n, ou null se não há arquivo para ele (antes do início ou depois do último dia gerado).
export function carregarConfronto(n) {
  const carregar = DIAS_DO_CONFRONTO[`./dados/confronto/${String(n).padStart(4, "0")}.json`];
  return carregar ? carregar() : Promise.resolve(null);
}

// Top 100 (de scripts/diario_top100.py): como no Confronto, um índice e um arquivo por dia.
const DIAS_DO_TOP100 = import.meta.glob("./dados/top100/*.json", { import: "default" });
let indiceDoTop100 = null;

export function carregarIndiceDoTop100() {
  indiceDoTop100 ??= import("./dados/top100.json")
    .then((m) => m.default)
    .catch((erro) => {
      indiceDoTop100 = null;
      throw erro;
    });
  return indiceDoTop100;
}

export function carregarTop100(n) {
  const carregar = DIAS_DO_TOP100[`./dados/top100/${String(n).padStart(4, "0")}.json`];
  return carregar ? carregar() : Promise.resolve(null);
}

// Whose Career? (de scripts/diario_carreira.py): um índice e um arquivo por dia.
const DIAS_DA_CARREIRA = import.meta.glob("./dados/carreira/*.json", { import: "default" });
let indiceDaCarreira = null;

export function carregarIndiceDaCarreira() {
  indiceDaCarreira ??= import("./dados/carreira.json")
    .then((m) => m.default)
    .catch((erro) => {
      indiceDaCarreira = null;
      throw erro;
    });
  return indiceDaCarreira;
}

export function carregarCarreira(n) {
  const carregar = DIAS_DA_CARREIRA[`./dados/carreira/${String(n).padStart(4, "0")}.json`];
  return carregar ? carregar() : Promise.resolve(null);
}

// Jogadores com foto oficial na NBA (de scripts/coletar_fotos_nba.py): quem não está aqui receberia a silhueta.
let fotosNba = null;

export function carregarFotosNba() {
  fotosNba ??= import("./dados/fotos_nba.json")
    .then((m) => new Set(m.default))
    .catch(() => new Set());
  return fotosNba;
}

export const fotoNba = (id) => `https://cdn.nba.com/headshots/nba/latest/260x190/${id}.png`;

// O id de um jogador pelo nome, para as telas que só recebem o nome (o simulador). Homônimos se separam pela
// temporada em que jogaram.
const porNome = new WeakMap();

export function idPeloNome(lista, nome, temporada) {
  if (!lista || !nome) return null;
  if (!porNome.has(lista)) {
    const mapa = new Map();
    for (const j of lista) mapa.set(j[1], [...(mapa.get(j[1]) ?? []), j]);
    porNome.set(lista, mapa);
  }
  const iguais = porNome.get(lista).get(nome) ?? [];
  const daEpoca = temporada && iguais.find(([, , inicio, fim]) => inicio <= temporada && temporada <= fim);
  return (daEpoca ?? iguais[0])?.[0] ?? null;
}

// Fotos livres do Wikimedia Commons (de scripts/coletar_fotos.py), com autor e licença para o crédito.
let fotos = null;

export function carregarFotos() {
  fotos ??= import("./dados/fotos.json")
    .then((m) => m.default)
    .catch(() => ({}));
  return fotos;
}

// Higher or Lower (de scripts/diario_maior_menor.py): um índice e um arquivo por dia.
const DIAS_DO_MAIOR_MENOR = import.meta.glob("./dados/maior-menor/*.json", { import: "default" });
let indiceDoMaiorMenor = null;

export function carregarIndiceDoMaiorMenor() {
  indiceDoMaiorMenor ??= import("./dados/maior-menor.json")
    .then((m) => m.default)
    .catch((erro) => {
      indiceDoMaiorMenor = null;
      throw erro;
    });
  return indiceDoMaiorMenor;
}

export function carregarMaiorMenor(n) {
  const carregar = DIAS_DO_MAIOR_MENOR[`./dados/maior-menor/${String(n).padStart(4, "0")}.json`];
  return carregar ? carregar() : Promise.resolve(null);
}

// Which Way?, Can You Nail It? (de scripts/diario_quadra.py), Where Does He Rank? (de scripts/diario_ranking.py) e
// What Connects Them? (de scripts/diario_conexoes.py) e Deep Cut (de scripts/diario_deep_cut.py): um índice e um
// arquivo por dia em cada jogo.
const DIAS = import.meta.glob("./dados/{caminho,cravar,ranking,conexoes,deepcut}/*.json", { import: "default" });
const INDICES = import.meta.glob("./dados/{caminho,cravar,ranking,conexoes,deepcut}.json", { import: "default" });

export const carregarIndice = (jogo) => INDICES[`./dados/${jogo}.json`]();

export function carregarDia(jogo, n) {
  const carregar = DIAS[`./dados/${jogo}/${String(n).padStart(4, "0")}.json`];
  return carregar ? carregar() : Promise.resolve(null);
}

// How Close? (de scripts/diario_alvo.py): todos os dias num arquivo só, e os totais de carreira de cada jogador.
export const carregarAlvo = () => import("./dados/alvo.json").then((m) => m.default);
export const carregarTotais = () => import("./dados/totais.json").then((m) => m.default);

// Can You Connect Them? (de scripts/diario_conectar.py): todos os dias num arquivo só, e quem jogou com quem.
export const carregarConectar = () => import("./dados/conectar.json").then((m) => m.default);
let companheiros = null;

export function carregarCompanheiros() {
  companheiros ??= import("./dados/companheiros.json")
    .then((m) => montarCompanheiros(m.default))
    .catch((erro) => {
      companheiros = null;
      throw erro;
    });
  return companheiros;
}

// Modo ilimitado (de scripts/ilimitado.py): um arquivo por jogo, com tudo o que pode ser sorteado.
const DO_ILIMITADO = import.meta.glob("./dados/ilimitado/*.json", { import: "default" });

export const carregarIlimitado = (jogo) => DO_ILIMITADO[`./dados/ilimitado/${jogo}.json`]();
