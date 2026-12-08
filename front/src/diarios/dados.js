// Os desafios e a lista de jogadores vêm de scripts/diarios.py. São carregados só quando alguém abre os diários
// (o Vite separa cada JSON num arquivo próprio), para não pesar no simulador.
let pedido = null;

export function carregarQuemFez() {
  pedido ??= Promise.all([import("./dados/quem-fez.json"), import("./dados/jogadores.json")])
    .then(([desafios, jogadores]) => ({ ...desafios.default, jogadores: jogadores.default }))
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
