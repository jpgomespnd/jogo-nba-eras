import { useEffect, useState } from "react";

// Base dos jogos diários: qual é o desafio de hoje, o progresso guardado no navegador e o texto de compartilhar.
// O dia troca à meia-noite de quem joga (como no Wordle); os desafios vêm prontos de scripts/diarios.py.

const DIA_EM_MS = 24 * 60 * 60 * 1000;

// "2026-12-08" no calendário de quem joga, sem depender do fuso de UTC.
export function hojeLocal(agora = new Date()) {
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

const diaUtc = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
};

// Número do desafio de hoje: 1 no dia de início. Antes do início dá 0 ou menos.
export function numeroDoDia(inicio, hoje = hojeLocal()) {
  return Math.round((diaUtc(hoje) - diaUtc(inicio)) / DIA_EM_MS) + 1;
}

export function diaDoNumero(inicio, numero) {
  return new Date(diaUtc(inicio) + (numero - 1) * DIA_EM_MS).toISOString().slice(0, 10);
}

export function msAteMeiaNoite(agora = new Date()) {
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  return meiaNoite - agora;
}

// 5h 03min 07s -> "05:03:07".
export function relogio(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [total / 3600, (total % 3600) / 60, total % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
}

const CHAVE = (jogo) => `jogo-nba-eras:diario:${jogo}`;

// Progresso de um jogo diário: { [numero]: { palpites, acertou, terminou } }. Sem armazenamento, vale só a visita.
export function lerProgresso(jogo) {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE(jogo)));
    return salvo && typeof salvo === "object" ? salvo : {};
  } catch {
    return {};
  }
}

export function salvarProgresso(jogo, progresso) {
  try {
    localStorage.setItem(CHAVE(jogo), JSON.stringify(progresso));
  } catch {
    // Aba anônima ou armazenamento cheio: o jogo continua, só não fica guardado.
  }
}

// Sequência atual (dias seguidos com acerto até hoje, ou até ontem se hoje ainda não acabou), a melhor sequência,
// quantos desafios foram jogados até o fim e quantos foram acertados.
export function estatisticas(progresso, hoje) {
  const terminados = Object.entries(progresso)
    .filter(([, r]) => r?.terminou)
    .map(([n, r]) => [Number(n), r.acertou]);
  const acertos = new Set(terminados.filter(([, a]) => a).map(([n]) => n));
  let melhor = 0;
  let corrente = 0;
  for (const n of [...acertos].sort((a, b) => a - b)) {
    corrente = acertos.has(n - 1) ? corrente + 1 : 1;
    melhor = Math.max(melhor, corrente);
  }
  let fim = acertos.has(hoje) ? hoje : progresso[hoje]?.terminou ? null : hoje - 1;
  let sequencia = 0;
  while (fim !== null && acertos.has(fim)) {
    sequencia += 1;
    fim -= 1;
  }
  return { sequencia, melhor, jogados: terminados.length, acertos: acertos.size };
}

// Quadradinhos do resultado: 🟥 por erro, ⬛ por pista pulada (palpite 0, no "Quem fez") e 🟩 no acerto (🟥⬛🟩).
export function quadradinhos({ palpites, acertou }) {
  return palpites
    .map((id, i) => (acertou && i === palpites.length - 1 ? "🟩" : id === 0 ? "⬛" : "🟥"))
    .join("");
}

// Link que abre direto um jogo diário (o App lê ?diario= ao carregar).
export const linkDoDiario = (jogo) => `${location.origin}${location.pathname}?diario=${jogo}`;

export function diarioDoLink() {
  return new URLSearchParams(location.search).get("diario");
}

// O dia de hoje que se atualiza sozinho à meia-noite (quem deixa a página aberta recebe o desafio novo).
export function useHoje() {
  const [hoje, setHoje] = useState(hojeLocal);
  useEffect(() => {
    const virada = setTimeout(() => setHoje(hojeLocal()), msAteMeiaNoite() + 500);
    return () => clearTimeout(virada);
  }, [hoje]);
  return hoje;
}

// "Nenê" e "nene", "Dončić" e "doncic": a busca ignora acentos, maiúsculas e pontuação.
export const normalizar = (texto) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "");
