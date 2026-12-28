import { useCallback, useEffect, useState } from "react";
import { JOGO_ALVO } from "./alvo.js";
import { JOGO_CONECTAR } from "./conectar.js";
import { JOGO_CONEXOES } from "./conexoes.js";
import { JOGO_DEEP_CUT } from "./deepCut.js";
import { carregarIlimitado, carregarJogadores } from "./dados.js";
import { JOGOS_DA_QUADRA } from "./quadra.js";
import { JOGO_RANKING } from "./ranking.js";

// Base do modo ilimitado: o sorteio no navegador e o progresso guardado, separado do progresso dos jogos diários.

export const TELAS_ILIMITADAS = [
  "quem-fez",
  "carreira",
  "maior-menor",
  "top100",
  ...JOGOS_DA_QUADRA,
  JOGO_ALVO,
  JOGO_RANKING,
  JOGO_CONEXOES,
  JOGO_CONECTAR,
  JOGO_DEEP_CUT,
].map((jogo) => `${jogo}-ilimitado`);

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

// Higher or Lower: um jogador que ainda não saiu e uma estatística que os dois têm, sem empate.
// anterior: quem estava à direita na rodada passada e agora vira a referência; sem ele (começo da partida), os dois
// são sorteados. Devolve null quando não sobra ninguém para comparar.
export function sortearRodada(jogadores, usados, anterior = null) {
  const jaFoi = new Set(usados);
  const livres = jogadores.filter((j) => !jaFoi.has(j.id));
  for (let i = livres.length - 1; i > 0; i -= 1) {
    const k = Math.floor(Math.random() * (i + 1));
    [livres[i], livres[k]] = [livres[k], livres[i]];
  }
  const referencias = anterior ? [anterior] : livres;
  for (const a of referencias) {
    for (const b of livres) {
      const opcoes = Object.keys(a.numeros).filter((e) => e in b.numeros && a.numeros[e] !== b.numeros[e]);
      if (opcoes.length) return { a: a.id, b: b.id, estatistica: sortear(opcoes) };
    }
  }
  return null;
}
