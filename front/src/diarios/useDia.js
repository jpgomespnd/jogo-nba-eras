import { useEffect, useState } from "react";
import { numeroDoDia, useHoje } from "./base.js";
import { carregarDia, carregarIndice } from "./dados.js";

// O desafio de hoje de um jogo com um arquivo por dia: { n, desafio, erro, tentar }.
// desafio: undefined enquanto carrega e null se não há desafio para hoje.
export function useDia(jogo) {
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  // O desafio guarda o número do dia, para o de ontem nunca aparecer como o de hoje.
  const [dia, setDia] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    carregarIndice(jogo)
      .then(setIndice)
      .catch((e) => setErro(e.message));
  }, [jogo, tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarDia(jogo, n)
      .then((desafio) => ativo && setDia({ n, desafio }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [jogo, n, tentativa]);

  function tentar() {
    setErro(null);
    setTentativa((x) => x + 1);
  }

  return { n, desafio: n !== null && dia?.n === n ? dia.desafio : undefined, erro, tentar };
}
