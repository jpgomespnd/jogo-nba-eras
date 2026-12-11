// "Can You Connect Them?": ir de um jogador a outro passando por companheiros de time. As duplas e os elencos vêm de
// scripts/diario_conectar.py.

export const JOGO_CONECTAR = "conectar";
// No segundo erro, acabou.
export const ERROS_MAXIMOS = 2;

// elencos: [[time, ano em que a temporada começa, [ids], [pares que não jogaram juntos: i * 100 + j]]].
// Devolve { tem(id), juntos(a, b) }; juntos: onde os dois jogaram juntos, [{ time, de, ate }], ou [] se nunca jogaram.
export function montarCompanheiros(elencos) {
  const doJogador = new Map();
  for (const elenco of elencos) {
    elenco[2].forEach((id, posicao) => {
      if (!doJogador.has(id)) doJogador.set(id, []);
      doJogador.get(id).push([elenco, posicao]);
    });
  }

  function juntos(a, b) {
    const periodos = [];
    for (const [[time, ano, ids, separados], posicao] of doJogador.get(a) ?? []) {
      const outra = ids.indexOf(b);
      if (outra < 0 || separados.includes(Math.min(posicao, outra) * 100 + Math.max(posicao, outra))) continue;
      const anterior = periodos.find((p) => p.time === time && p.ate === ano);
      if (anterior) anterior.ate = ano + 1;
      else periodos.push({ time, de: ano, ate: ano + 1 });
    }
    return periodos;
  }

  return { tem: (id) => doJogador.has(id), juntos };
}

// "Denver Nuggets 2006–08"
export const ondeJogaram = (periodos) =>
  periodos.map(({ time, de, ate }) => `${time} ${de}–${String(ate % 100).padStart(2, "0")}`).join(", ");

// corrente: os ids já ligados, na ordem (sem as pontas); errados: [[jogador, palpite]], os pares que nunca jogaram juntos.
export function situacao({ juntos }, { de, para, exemplo }, corrente, errados) {
  const ultimo = corrente.at(-1) ?? de;
  const acertou = juntos(ultimo, para).length > 0;
  const perdeu = errados.length >= ERROS_MAXIMOS;
  return { ultimo, acertou, terminou: acertou || perdeu, aMais: Math.max(0, corrente.length - exemplo.length) };
}

export const ICONES = ["🎯", "🏀", "🔗"];
export const iconeDe = (aMais) => ICONES[Math.min(aMais, 2)];
