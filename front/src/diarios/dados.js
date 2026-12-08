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
