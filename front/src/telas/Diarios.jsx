import { useContext, useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, useHoje } from "../diarios/base.js";
import { JOGO_CONFRONTO } from "../diarios/confronto.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { iniciosDosJogos, JOGOS } from "../diarios/lista.js";
import { ContextoNavegar } from "../navegacao.js";
import { PALPITES } from "./QuemFez.jsx";
import "../diarios/diarios.css";

const comecou = (r) => Boolean(r.comecou) || Object.values(r).some((v) => Array.isArray(v) && v.length > 0);

// O quadro de um jogo: tocar em qualquer parte abre o de hoje; o ∞ ao lado abre o ilimitado.
function Quadro({ jogo, texto, fim, inicio, hoje }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  const n = numeroDoDia(inicio, hoje);
  const progresso = lerProgresso(jogo);
  const hojeFoi = progresso[n];
  const resultado = hojeFoi ? fim(hojeFoi) : null;
  const { sequencia } = estatisticas(progresso, n);
  // A luz do ingresso: verde se acertou hoje, vermelha se errou, apagada se ainda não terminou.
  const luz = hojeFoi?.terminou ? (hojeFoi.acertou ? "verde" : "vermelha") : "apagada";
  return (
    <li className={`quadro luz-${luz}`}>
      <span className="quadro-luz" aria-hidden="true" />
      <button className="quadro-jogar" onClick={() => irPara(jogo)}>
        <strong className="quadro-titulo">{t(`${texto}_titulo`)}</strong>
        <span className="quadro-resumo">{t(`${texto}_resumo`, { n: PALPITES })}</span>
        <span className={`quadro-situacao ${resultado ? "feito" : ""}`}>
          {resultado ? (
            <>
              <span aria-hidden="true">✓</span> {resultado}
            </>
          ) : (
            t(hojeFoi && comecou(hojeFoi) ? "diario_continuar" : "diario_jogar")
          )}
          {sequencia > 0 && (
            <span className="quadro-sequencia" role="img" aria-label={t("diario_sequencia_curta", { n: sequencia })}>
              ×{sequencia}
            </span>
          )}
        </span>
      </button>
      {jogo !== JOGO_CONFRONTO && (
        <button
          className="quadro-ilimitado"
          title={t("ilimitado_jogar")}
          aria-label={`${t(`${texto}_titulo`)}: ${t("ilimitado_jogar")}`}
          onClick={() => irPara(`${jogo}-ilimitado`)}
        >
          ∞
        </button>
      )}
    </li>
  );
}

// O resultado de hoje de cada jogo já terminado: [{ texto, resultado }].
function feitosHoje(inicios, hoje) {
  return JOGOS.flatMap(({ jogo, texto, fim }) => {
    const r = lerProgresso(jogo)[numeroDoDia(inicios[jogo], hoje)];
    const resultado = r ? fim(r) : null;
    return resultado ? [{ texto, resultado }] : [];
  });
}

// O placar do dia: quantos jogos de hoje já terminaram e, com pelo menos um, o dia inteiro para compartilhar.
function PlacarDoDia({ inicios, hoje }) {
  const t = useTexto();
  const feitos = feitosHoje(inicios, hoje);
  const [, mes, dia] = hoje.split("-");
  const texto = [
    t("diarios_dia_compartilhar", { data: `${dia}/${mes}`, n: feitos.length, total: JOGOS.length }),
    ...feitos.map((f) => `✓ ${t(`${f.texto}_titulo`)}: ${f.resultado}`),
  ].join("\n");
  return (
    <div className="placar-do-dia">
      <p>
        {t("diarios_dia", {
          n: <b className="placar-numero">{feitos.length}</b>,
          total: <b className="placar-numero">{JOGOS.length}</b>,
        })}
      </p>
      {feitos.length > 0 && <BotaoCompartilharDiario jogo="diarios" texto={texto} rotulo={t("diarios_compartilhar_dia")} />}
    </div>
  );
}

// Os jogos diários em duas colunas: todos cabem na primeira tela, sem rolar.
export default function Diarios() {
  const t = useTexto();
  const hoje = useHoje();
  const [inicios, setInicios] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    iniciosDosJogos()
      .then(setInicios)
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario diario-inicio">
        <header className="diario-inicio-cabeca">
          <h1 className="chamada-titulo">{t("diarios_titulo")}</h1>
          <Contagem />
        </header>
        {inicios && <PlacarDoDia inicios={inicios} hoje={hoje} />}
        {inicios ? (
          <ul className="quadros">
            {JOGOS.map((j) => (
              <Quadro key={j.jogo} {...j} inicio={inicios[j.jogo]} hoje={hoje} />
            ))}
          </ul>
        ) : (
          <Aviso
            erro={erro}
            aoTentar={() => {
              setErro(null);
              setTentativa((x) => x + 1);
            }}
          >
            <p>{t("diario_carregando")}</p>
          </Aviso>
        )}
      </main>
      <Rodape>{t("rodape_diario")}</Rodape>
    </div>
  );
}
