import { useEffect, useMemo, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { numero } from "../formato.js";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, quadradinhos, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarCarreira, carregarIndiceDaCarreira, carregarJogadores } from "../diarios/dados.js";
import Numeros from "../diarios/Numeros.jsx";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

const JOGO = "carreira";
const PALPITES = 6;
const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:carreira:regras";
const VAZIO = { palpites: [], acertou: false, terminou: false };
const PREMIOS = ["mvp", "mvp_finais", "titulos", "all_star", "all_nba", "dpoy", "calouro", "sexto_homem", "evolucao"];

function jaViuAsRegras() {
  try {
    return localStorage.getItem(CHAVE_REGRAS_VISTAS) === "1";
  } catch {
    return false;
  }
}

function marcarRegrasVistas() {
  try {
    localStorage.setItem(CHAVE_REGRAS_VISTAS, "1");
  } catch {
    // Sem armazenamento: as regras abrem de novo na próxima visita.
  }
}

const media = (v) => (v === null || v === undefined ? "—" : numero(v, 1));

function Tabela({ linhas }) {
  const t = useTexto();
  const colunas = ["temporada", "idade", "time", "jogos", "min", "pts", "reb", "ast"];
  return (
    <section className="painel carreira-tabela" aria-labelledby="titulo-tabela">
      <h2 id="titulo-tabela" className="titulo-secao">
        {t("carreira_a_tabela")}
      </h2>
      <div className="carreira-rolagem" tabIndex={0} role="region" aria-labelledby="titulo-tabela">
        <table>
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c} scope="col" className={`coluna-${c}`}>
                  {t(`carreira_col_${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.temporada}>
                <th scope="row">{l.temporada}</th>
                <td>{l.idade ?? "—"}</td>
                <td translate="no">{l.times.join(" / ")}</td>
                <td>{l.jogos}</td>
                <td>{media(l.min)}</td>
                <td className="carreira-pts">{media(l.pts)}</td>
                <td>{media(l.reb)}</td>
                <td>{media(l.ast)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const traduzirPosicao = (posicao, t) =>
  posicao
    .split("-")
    .map((p) => t(`posicao_${p.toLowerCase()}`))
    .join(" / ");

function textosDasPistas(p, t) {
  const premios = PREMIOS.filter((k) => p.premios[k]).map((k) => t(`premio_${k}`, { n: p.premios[k] }));
  const origem = [p.escola && t("carreira_escola", { escola: p.escola }), p.pais && t("carreira_pais", { pais: p.pais })]
    .filter(Boolean)
    .join(" · ");
  return [
    p.posicao ? traduzirPosicao(p.posicao, t) : t("carreira_sem_dado"),
    p.draft
      ? p.draft.escolha
        ? t("carreira_draft", { ano: p.draft.ano, escolha: p.draft.escolha, rodada: p.draft.rodada })
        : t("carreira_draft_ano", { ano: p.draft.ano })
      : t("carreira_sem_draft"),
    origem || t("carreira_sem_dado"),
    premios.length ? premios.join(" · ") : t("carreira_sem_premios"),
    <span key="i" translate="no">
      {p.iniciais}
    </span>,
  ].map((texto, i) => ({ texto, titulo: t(`carreira_pista_${i + 1}`) }));
}

function Pistas({ pistas, abertas }) {
  const t = useTexto();
  return (
    <section className="painel" aria-labelledby="titulo-pistas">
      <h2 id="titulo-pistas" className="titulo-secao">
        {t("pistas")}
      </h2>
      <ol className="pistas">
        {pistas.map((pista, i) => (
          <li key={i} className={`pista ${i < abertas ? "aberta" : "fechada"}`}>
            <span className="pista-rotulo">{pista.titulo}</span>
            <span>{i < abertas ? pista.texto : t("pista_fechada", { n: i + 1 })}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Palpites({ palpites, resposta, nomes }) {
  const t = useTexto();
  if (!palpites.length) return null;
  return (
    <ol className="palpites" aria-label={t("seus_palpites")}>
      {palpites.map((id, i) => (
        <li key={id} className={id === resposta ? "palpite certo" : "palpite errado"}>
          <span className="palpite-numero">{i + 1}</span>
          <span translate="no">{nomes.get(id)}</span>
          <span className="palpite-marca" aria-label={t(id === resposta ? "certo" : "errado")}>
            {id === resposta ? "✓" : "✗"}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function Carreira() {
  const t = useTexto();
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  const [jogadores, setJogadores] = useState(null);
  const [dia, setDia] = useState(undefined);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [regras, setRegras] = useState(() => !jaViuAsRegras());

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    Promise.all([carregarIndiceDaCarreira(), carregarJogadores()])
      .then(([i, j]) => {
        setIndice(i);
        setJogadores(j);
      })
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarCarreira(n)
      .then((d) => ativo && setDia(d))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [n, tentativa]);

  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const resultado = (n && progresso[n]) || VAZIO;

  function palpitar(id) {
    if (resultado.terminou) return;
    const palpites = [...resultado.palpites, id];
    const acertou = id === dia.jogador;
    const novo = { ...progresso, [n]: { palpites, acertou, terminou: acertou || palpites.length >= PALPITES } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  function fecharRegras() {
    marcarRegrasVistas();
    setRegras(false);
  }

  const regrasDoJogo = (
    <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
      <ul className="regras-lista">
        <li>{t("carreira_regra_1")}</li>
        <li>{t("carreira_regra_2", { n: PALPITES })}</li>
        <li>{t("carreira_regra_3")}</li>
        <li>{t("carreira_regra_4")}</li>
      </ul>
    </Regras>
  );

  let corpo;
  if (dia === undefined || !jogadores) {
    corpo = (
      <Aviso erro={erro} aoTentar={() => setTentativa((x) => x + 1)}>
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (dia === null) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    const abertas = resultado.terminou ? 5 : Math.min(5, resultado.palpites.length);
    const nome = nomes.get(dia.jogador);
    const ultima = dia.linhas.at(-1);
    const placar = resultado.acertou ? `${resultado.palpites.length}/${PALPITES}` : `X/${PALPITES}`;
    const texto = `${t("carreira_titulo")} #${n} · ${placar}\n${quadradinhos(resultado)}`;
    corpo = (
      <>
        {resultado.terminou && (
          <section className={`painel diario-resultado ${resultado.acertou ? "acertou" : "errou"}`} aria-live="polite">
            <div className="carreira-revelado">
              <FotoDoJogador
                id={dia.jogador}
                nome={nome}
                time={dia.time_atual}
                temporada={ultima?.temporada}
                numero={dia.camisa}
                iniciais={dia.pistas.iniciais}
              />
              <div>
                <p className="diario-veredito">
                  {resultado.acertou ? t("acertou_em", { n: resultado.palpites.length }) : t("nao_foi_dessa_vez")}
                </p>
                <p className="diario-resposta">{t("era_ele", { nome: <strong translate="no">{nome}</strong> })}</p>
              </div>
            </div>
            <p className="diario-quadradinhos" aria-hidden="true">
              {quadradinhos(resultado)}
            </p>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} />
            <Contagem />
          </section>
        )}
        <div className="carreira-colunas">
        {!resultado.terminou && (
          <section className="diario-palpite" aria-labelledby="titulo-palpite">
            <h2 id="titulo-palpite" className="titulo-secao">
              {t("palpite_n_de", { n: resultado.palpites.length + 1, total: PALPITES })}
            </h2>
            <BuscaJogador jogadores={jogadores} aoEscolher={palpitar} ignorar={resultado.palpites} />
          </section>
        )}
        <Palpites palpites={resultado.palpites} resposta={dia.jogador} nomes={nomes} />
        <Tabela linhas={dia.linhas} />
        <Pistas pistas={textosDasPistas(dia.pistas, t)} abertas={abertas} />
        </div>
      </>
    );
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario diario-largo carreira">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("carreira_titulo")}</h1>
          </div>
          <button className="botao botao-discreto" onClick={() => setRegras(true)}>
            {t("como_jogar")}
          </button>
        </header>
        {corpo}
      </main>
      <Rodape>{t("rodape_carreira")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}
