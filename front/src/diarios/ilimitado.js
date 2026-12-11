import { useCallback, useEffect, useState } from "react";
import { carregarIlimitado, carregarJogadores } from "./dados.js";
import { JOGOS_DA_QUADRA } from "./quadra.js";

// Base do modo ilimitado: o sorteio no navegador e o progresso guardado, separado do progresso dos jogos diários.

export const TELAS_ILIMITADAS = ["quem-fez", "carreira", "maior-menor", "top100", ...JOGOS_DA_QUADRA].map(
  (jogo) => `${jogo}-ilimitado`,
);

const CHAVE = (jogo) => `jogo-nba-eras:ilimitado:${jogo}`;

function ler(jogo) {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE(jogo)));
    return salvo && typeof salvo === "object" ? salvo : {};
  } catch {
    return {};
  }
}

// Estado guardado no navegador: devolve [estado, guardar].
export function useGuardado(jogo, inicial) {
  const [estado, setEstado] = useState(() => ({ ...inicial, ...ler(jogo) }));
  function guardar(novo) {
    setEstado(novo);
    try {
      localStorage.setItem(CHAVE(jogo), JSON.stringify(novo));
    } catch {
      // Sem armazenamento: o jogo continua, só não fica guardado.
    }
  }
  return [estado, guardar];
}

// Os dados do jogo e a lista de jogadores da busca: { dados, jogadores, erro, tentar }.
export function useDados(jogo) {
  const [carregado, setCarregado] = useState({ dados: null, jogadores: null });
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let ativo = true;
    Promise.all([carregarIlimitado(jogo), carregarJogadores()])
      .then(([dados, jogadores]) => ativo && setCarregado({ dados, jogadores }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [jogo, tentativa]);
  const tentar = useCallback(() => {
    setErro(null);
    setTentativa((n) => n + 1);
  }, []);
  return { ...carregado, erro, tentar };
}

const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Sorteia um desafio ainda não visto; quando acabam todos, começa outra volta (sem repetir o que acabou de sair).
export function proximoDesafio(chaves, vistos) {
  const jaFoi = new Set(vistos);
  const livres = chaves.filter((c) => !jaFoi.has(c));
  if (livres.length) return { atual: sortear(livres), vistos };
  const ultimo = vistos.at(-1);
  return { atual: sortear(chaves.filter((c) => c !== ultimo)), vistos: [] };
}

// Higher or Lower: dois jogadores que ainda não saíram e uma estatística que os dois têm, sem empate.
// Tudo ao acaso; devolve null quando não sobra nenhum par.
export function sortearRodada(jogadores, usados) {
  const jaFoi = new Set(usados);
  const livres = jogadores.filter((j) => !jaFoi.has(j.id));
  for (let i = livres.length - 1; i > 0; i -= 1) {
    const k = Math.floor(Math.random() * (i + 1));
    [livres[i], livres[k]] = [livres[k], livres[i]];
  }
  for (let i = 0; i < livres.length; i += 1) {
    for (let k = i + 1; k < livres.length; k += 1) {
      const [a, b] = [livres[i], livres[k]];
      const opcoes = Object.keys(a.numeros).filter((e) => e in b.numeros && a.numeros[e] !== b.numeros[e]);
      if (opcoes.length) return { a: a.id, b: b.id, estatistica: sortear(opcoes) };
    }
  }
  return null;
}
