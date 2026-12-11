import { useContext, useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, useHoje } from "../diarios/base.js";
import { JOGO_CONFRONTO } from "../diarios/confronto.js";
import Contagem from "../diarios/Contagem.jsx";
import {
  carregarAlvo,
  carregarConectar,
  carregarIndice,
  carregarIndiceDaCarreira,
  carregarIndiceDoMaiorMenor,
  carregarIndiceDoConfronto,
  carregarIndiceDoTop100,
  carregarQuemFez,
} from "../diarios/dados.js";
import { JOGO_ALVO } from "../diarios/alvo.js";
import { iconeDe, JOGO_CONECTAR } from "../diarios/conectar.js";
import { JOGO_CONEXOES } from "../diarios/conexoes.js";
import { JOGOS_DA_QUADRA } from "../diarios/quadra.js";
import { JOGO_RANKING, TAMANHO } from "../diarios/ranking.js";
import { JOGO_TOP100 } from "../diarios/top100.js";
import { ContextoNavegar } from "../navegacao.js";
import { JOGO as QUEM_FEZ, PALPITES } from "./QuemFez.jsx";
import "../diarios/diarios.css";

// Os jogos, na ordem em que aparecem. fim(r): o resultado de hoje, em poucas letras, ou null se ainda não terminou.
const quandoTermina = (texto) => (r) => (r.terminou ? texto(r) : null);
const porcentagem = quandoTermina((r) => `${r.nota}%`);
const palpites = (total) => quandoTermina((r) => `${r.acertou ? r.palpites.length : "X"}/${total}`);

const JOGOS = [
  { jogo: QUEM_FEZ, texto: "quem_fez", fim: palpites(PALPITES) },
  { jogo: JOGO_CONFRONTO, texto: "confronto", fim: (r) => (r.resultado ? `${r.pontos}/100` : null) },
  { jogo: JOGO_TOP100, texto: "top100", fim: quandoTermina((r) => `${r.acertos.length}/${r.tamanho ?? 100}`) },
  { jogo: "carreira", texto: "carreira", fim: palpites(6) },
  { jogo: "maior-menor", texto: "mm", fim: quandoTermina((r) => `${r.respostas.filter(Boolean).length}/10`) },
  ...[...JOGOS_DA_QUADRA, JOGO_ALVO].map((jogo) => ({ jogo, texto: jogo, fim: porcentagem })),
  { jogo: JOGO_RANKING, texto: "ranking", fim: quandoTermina((r) => `${r.pontos}/${TAMANHO}`) },
  { jogo: JOGO_CONEXOES, texto: "conexoes", fim: quandoTermina((r) => `${r.achados}/4`) },
  { jogo: JOGO_CONECTAR, texto: "conectar", fim: quandoTermina((r) => (r.acertou ? iconeDe(r.aMais) : "X")) },
];

// O dia #1 de cada jogo: { jogo: data }.
async function carregarInicios() {
  const inicios = await Promise.all([
    carregarQuemFez(),
    carregarIndiceDoConfronto(),
    carregarIndiceDoTop100(),
    carregarIndiceDaCarreira(),
    carregarIndiceDoMaiorMenor(),
    ...JOGOS_DA_QUADRA.map(carregarIndice),
    carregarAlvo(),
    carregarIndice(JOGO_RANKING),
    carregarIndice(JOGO_CONEXOES),
    carregarConectar(),
  ]);
  return Object.fromEntries(JOGOS.map(({ jogo }, k) => [jogo, inicios[k].inicio]));
}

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
  return (
    <li className="quadro">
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
              {`🔥 ${sequencia}`}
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

// Os jogos diários em duas colunas: todos cabem na primeira tela, sem rolar.
export default function Diarios() {
  const t = useTexto();
  const hoje = useHoje();
  const [inicios, setInicios] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    carregarInicios()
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
