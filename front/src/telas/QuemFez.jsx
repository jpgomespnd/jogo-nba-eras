import { useEffect, useMemo, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { numero } from "../formato.js";
import { useIdioma, useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, quadradinhos, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarQuemFez } from "../diarios/dados.js";
import BotaoConfirmar from "../componentes/BotaoConfirmar.jsx";
import { dataPorExtenso, PULOU_A_PISTA, textosDasPistas } from "../diarios/quemFez.jsx";
import Numeros from "../diarios/Numeros.jsx";
import BotaoIlimitado from "../diarios/BotaoIlimitado.jsx";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

export const JOGO = "quem-fez";
export const PALPITES = 6;
const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:quem-fez:regras";

// Estatísticas grandes da linha; arremessos e minutos vão numa linha menor embaixo.
const PRINCIPAIS = ["pts", "reb", "ast", "stl", "blk"];
const valor = (n) => (n === null || n === undefined ? "—" : numero(n));
const tentativas = (feitos, tentados) => (feitos === null || tentados === null ? "—" : `${feitos}/${tentados}`);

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
    // Sem armazenamento: as regras abrem de novo na próxima visita, sem problema.
  }
}

// O placar de LED do ginásio: os números grandes acesos, os arremessos embaixo e uma luz vermelha por erro.
const led = (n) => (Number.isInteger(n) && n >= 0 && n < 10 ? `0${n}` : valor(n));

export function Linha({ linha, erros = 0, total = PALPITES }) {
  const t = useTexto();
  return (
    <section className="painel diario-linha placar-led" aria-labelledby="titulo-linha">
      <h2 id="titulo-linha" className="titulo-secao">
        {t("quem_fez_a_linha")}
      </h2>
      <dl className="linha-principais">
        {PRINCIPAIS.map((c) => (
          <div key={c}>
            <dt>{t(`sigla_${c}`)}</dt>
            <dd className="placar-numero">{led(linha[c])}</dd>
          </div>
        ))}
      </dl>
      <dl className="linha-secundarias">
        <div>
          <dt>{t("sigla_fg")}</dt>
          <dd>{tentativas(linha.fgm, linha.fga)}</dd>
        </div>
        <div>
          <dt>{t("sigla_3p")}</dt>
          <dd>{tentativas(linha.fg3m, linha.fg3a)}</dd>
        </div>
        <div>
          <dt>{t("sigla_ft")}</dt>
          <dd>{tentativas(linha.ftm, linha.fta)}</dd>
        </div>
        <div>
          <dt>{t("sigla_min")}</dt>
          <dd>{valor(linha.minutes)}</dd>
        </div>
      </dl>
      <div className="placar-erros">
        <span>{t("erros")}</span>
        <ol aria-label={t("erros_de", { n: erros, total })}>
          {Array.from({ length: total }, (_, i) => (
            <li key={i} className={i < erros ? "acesa" : ""} />
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Pistas({ pistas, abertas }) {
  const t = useTexto();
  return (
    <section className="painel" aria-labelledby="titulo-pistas">
      <h2 id="titulo-pistas" className="titulo-secao">
        {t("pistas")}
      </h2>
      <ol className="pistas pistas-cartao">
        {pistas.map((pista, i) =>
          i < abertas ? (
            <li key={i} className="pista aberta">
              <span className="pista-rotulo">{pista.titulo}</span>
              <span>{pista.texto}</span>
            </li>
          ) : (
            <li key={i} className="pista fechada">
              <span className="pista-rotulo">{pista.titulo}</span>
              <span>{t("pista_fechada", { n: i })}</span>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}

export function Palpites({ palpites, resposta, nomes }) {
  const t = useTexto();
  if (!palpites.length) return null;
  return (
    <ol className="palpites" aria-label={t("seus_palpites")}>
      {palpites.map((id, i) =>
        id === PULOU_A_PISTA ? (
          <li key={i} className="palpite pulada">
            <span className="palpite-numero">{i + 1}</span>
            <span>{t("pista_pulada")}</span>
            <span className="palpite-marca" aria-hidden="true">
              –
            </span>
          </li>
        ) : (
          <li key={i} className={id === resposta ? "palpite certo" : "palpite errado"}>
            <span className="palpite-numero">{i + 1}</span>
            <span translate="no">{nomes.get(id)}</span>
            <span className="palpite-marca" aria-label={t(id === resposta ? "certo" : "errado")}>
              {id === resposta ? "✓" : "✗"}
            </span>
          </li>
        ),
      )}
    </ol>
  );
}

function Resultado({ desafio, resultado, nome, numeroDoDesafio, numeros }) {
  const t = useTexto();
  const idioma = useIdioma();
  const p = desafio.pistas;
  const [nosso, deles] = p.placar;
  const placar = resultado.acertou ? `${resultado.palpites.length}/${PALPITES}` : `X/${PALPITES}`;
  const textoDoResultado = `${t("quem_fez_titulo")} #${numeroDoDesafio} · ${placar}
${quadradinhos(resultado)}`;
  const casa = p.em_casa ? `${p.time.sigla} ${nosso} x ${deles} ${p.rival.sigla}` : `${p.time.sigla} ${nosso} @ ${deles} ${p.rival.sigla}`;
  return (
    <section className={`painel diario-resultado ${resultado.acertou ? "acertou" : "errou"}`} aria-live="polite">
      <div className="carreira-revelado">
        <FotoDoJogador id={desafio.jogador} nome={nome} iniciais={p.iniciais} />
        <div>
          <p className="diario-veredito">
            {resultado.acertou
              ? t("acertou_em", { n: resultado.palpites.length })
              : t(resultado.desistiu ? "desistiu" : "nao_foi_dessa_vez")}
          </p>
          <p className="diario-resposta">
            {t("era_ele", { nome: <strong translate="no">{nome}</strong> })}
          </p>
        </div>
      </div>
      <p className="diario-jogo">
        {dataPorExtenso(p.data, idioma)} · {t(p.playoffs ? "playoffs" : "temporada_regular")} ·{" "}
        <span translate="no">{casa}</span>
      </p>
      <p className="diario-quadradinhos" aria-hidden="true">
        {quadradinhos(resultado)}
      </p>
      <div className="acoes">
        <BotaoCompartilharDiario jogo={JOGO} texto={textoDoResultado} />
      </div>
      <Numeros numeros={numeros} />
      <Contagem />
    </section>
  );
}

export default function QuemFez() {
  const t = useTexto();
  const idioma = useIdioma();
  const hoje = useHoje();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [regras, setRegras] = useState(() => !jaViuAsRegras());

  useEffect(() => {
    carregarQuemFez()
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  const nomes = useMemo(() => new Map((dados?.jogadores ?? []).map((j) => [j[0], j[1]])), [dados]);

  function fecharRegras() {
    marcarRegrasVistas();
    setRegras(false);
  }

  const regrasDoJogo = (
    <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
      <ul className="regras-lista">
        <li>{t("regra_1")}</li>
        <li>{t("regra_2", { n: PALPITES })}</li>
        <li>{t("regra_3")}</li>
        <li>{t("regra_4")}</li>
      </ul>
    </Regras>
  );

  if (!dados) {
    return (
      <div className="tela">
        <Topo />
        <main className="conteudo diario">
          <Aviso erro={erro} aoTentar={() => setTentativa((n) => n + 1)}>
            <p>{t("diario_carregando")}</p>
          </Aviso>
        </main>
        {regrasDoJogo}
      </div>
    );
  }

  const n = numeroDoDia(dados.inicio, hoje);
  const desafio = dados.desafios[n - 1];
  const resultado = progresso[n] ?? { palpites: [], acertou: false, terminou: false };
  const abertas = resultado.terminou ? 6 : Math.min(6, 1 + resultado.palpites.length);

  function guardar(dia) {
    const novo = { ...progresso, [n]: dia };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  // id = PULOU_A_PISTA: gasta o palpite só para abrir a próxima pista.
  function palpitar(id) {
    if (resultado.terminou) return;
    const palpites = [...resultado.palpites, id];
    const acertou = id === desafio.jogador;
    guardar({ palpites, acertou, terminou: acertou || palpites.length >= PALPITES });
  }

  function desistir() {
    if (!resultado.terminou) guardar({ ...resultado, acertou: false, terminou: true, desistiu: true });
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario diario-largo">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("quem_fez_titulo")}</h1>
          </div>
          <div className="diario-cabeca-botoes">
            <BotaoIlimitado jogo="quem-fez" />
            <button className="botao botao-discreto" onClick={() => setRegras(true)}>
              {t("como_jogar")}
            </button>
          </div>
        </header>

        {!desafio ? (
          <div className="aviso">
            <p>{n < 1 ? t("diario_ainda_nao", { data: dataPorExtenso(dados.inicio, idioma) }) : t("diario_acabou")}</p>
          </div>
        ) : (
          <div className="diario-colunas">
            <div className="diario-coluna">
            <Linha
              linha={desafio.linha}
              erros={resultado.palpites.filter((id) => id !== desafio.jogador).length}
            />
            {resultado.terminou ? (
              <Resultado
                desafio={desafio}
                resultado={resultado}
                nome={nomes.get(desafio.jogador)}
                numeroDoDesafio={n}
                numeros={estatisticas(progresso, n)}
              />
            ) : (
              <section className="diario-palpite" aria-labelledby="titulo-palpite">
                <h2 id="titulo-palpite" className="titulo-secao">
                  {t("palpite_n_de", { n: resultado.palpites.length + 1, total: PALPITES })}
                </h2>
                <BuscaJogador jogadores={dados.jogadores} aoEscolher={palpitar} ignorar={resultado.palpites} />
                <div className="palpite-botoes">
                  {resultado.palpites.length < PALPITES - 1 && (
                    <button
                      type="button"
                      className="botao botao-discreto"
                      onClick={() => palpitar(PULOU_A_PISTA)}
                    >
                      {t("pular_pista")}
                    </button>
                  )}
                  <BotaoConfirmar aoConfirmar={desistir}>{t("desistir")}</BotaoConfirmar>
                </div>
              </section>
            )}
            </div>
            <div className="diario-coluna">
            <Palpites palpites={resultado.palpites} resposta={desafio.jogador} nomes={nomes} />
            <Pistas pistas={textosDasPistas(desafio.pistas, t)} abertas={abertas} />
            </div>
          </div>
        )}
      </main>
      <Rodape>{t("rodape_diario")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}
