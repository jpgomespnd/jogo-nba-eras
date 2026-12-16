import { useContext, useEffect, useState } from "react";
import { useTexto } from "../idioma.js";
import { ContextoNavegar, ContextoTela } from "../navegacao.js";
import { lerProgresso, msAteMeiaNoite, numeroDoDia, relogio, useHoje } from "./base.js";
import { iniciosDosJogos, JOGOS } from "./lista.js";

// O próximo jogo de hoje ainda não terminado, seguindo a ordem da lista a partir do jogo aberto (e voltando ao
// começo). null quando todos já terminaram.
function proximoJogo(atual, inicios, hoje) {
  const k = JOGOS.findIndex((j) => j.jogo === atual);
  for (let passo = 1; passo < JOGOS.length; passo++) {
    const j = JOGOS[(k + passo) % JOGOS.length];
    const feito = lerProgresso(j.jogo)[numeroDoDia(inicios[j.jogo], hoje)];
    if (!feito || !j.fim(feito)) return j;
  }
  return null;
}

// No fim de cada jogo diário: vai direto para o próximo que falta hoje.
function ProximoDiario({ atual }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  const hoje = useHoje();
  const [inicios, setInicios] = useState(null);
  useEffect(() => {
    iniciosDosJogos()
      .then(setInicios)
      .catch(() => {});
  }, []);
  if (!inicios) return null;
  const proximo = proximoJogo(atual, inicios, hoje);
  if (!proximo) {
    return (
      <button className="botao proximo-diario" onClick={() => irPara("diarios")}>
        {t("diario_todos_feitos")}
      </button>
    );
  }
  return (
    <button className="botao proximo-diario" onClick={() => irPara(proximo.jogo)}>
      {t("diario_proximo_jogo", { jogo: t(`${proximo.texto}_titulo`) })} <span aria-hidden="true">→</span>
    </button>
  );
}

// "Próximo desafio em 05:12:33", contando a cada segundo. No fim de um jogo diário, com o botão do próximo jogo.
export default function Contagem() {
  const t = useTexto();
  const tela = useContext(ContextoTela);
  const [falta, setFalta] = useState(msAteMeiaNoite);
  useEffect(() => {
    const tique = setInterval(() => setFalta(msAteMeiaNoite()), 1000);
    return () => clearInterval(tique);
  }, []);
  const contagem = (
    <p className="diario-contagem">
      {t("diario_proximo_em")} <time className="placar-numero">{relogio(falta)}</time>
    </p>
  );
  if (!JOGOS.some((j) => j.jogo === tela)) return contagem;
  return (
    <>
      <ProximoDiario key={tela} atual={tela} />
      {contagem}
    </>
  );
}
