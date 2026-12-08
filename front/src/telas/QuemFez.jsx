import { useEffect, useMemo, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { compartilhar } from "../compartilhar.js";
import { numero } from "../formato.js";
import { useIdioma, useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, linkDoDiario, numeroDoDia, quadradinhos, salvarProgresso, useHoje } from "../diarios/base.js";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarQuemFez } from "../diarios/dados.js";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

export const JOGO = "quem-fez";
export const PALPITES = 6;
const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:quem-fez:regras";
const TEMPO_DO_AVISO = 2500;

// Estatísticas grandes da linha; arremessos e minutos vão numa linha menor embaixo.
const PRINCIPAIS = ["pts", "reb", "ast", "stl", "blk"];
const valor = (n) => (n === null || n === undefined ? "—" : numero(n));
const tentativas = (feitos, tentados) => (feitos === null || tentados === null ? "—" : `${feitos}/${tentados}`);

function dataPorExtenso(iso, idioma) {
  return new Intl.DateTimeFormat(idioma === "pt" ? "pt-BR" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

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

function Linha({ linha }) {
  const t = useTexto();
  return (
    <section className="painel diario-linha" aria-labelledby="titulo-linha">
      <h2 id="titulo-linha" className="titulo-secao">
        {t("quem_fez_a_linha")}
      </h2>
      <dl className="linha-principais">
        {PRINCIPAIS.map((c) => (
          <div key={c}>
            <dt>{t(`sigla_${c}`)}</dt>
            <dd className="placar-numero">{valor(linha[c])}</dd>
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
    </section>
  );
}

// As seis pistas, na ordem em que abrem: a temporada já vem aberta e cada erro abre a próxima.
function textosDasPistas(p, t) {
  const [nosso, deles] = p.placar;
  const time = <span translate="no">{p.time.nome}</span>;
  const rival = <span translate="no">{p.rival.nome}</span>;
  return [
    t(p.playoffs ? "pista_temporada_playoffs" : "pista_temporada_regular", { temporada: p.temporada }),
    t(p.venceu ? "pista_venceu" : "pista_perdeu", { nosso, deles }),
    t(p.em_casa ? "pista_rival_casa" : "pista_rival_fora", { rival }),
    t("pista_time", { time }),
    p.medias
      ? t("pista_medias", {
          pts: numero(p.medias.pts, 1),
          reb: numero(p.medias.reb, 1),
          ast: numero(p.medias.ast, 1),
          jogos: p.medias.jogos,
        })
      : t("pista_sem_medias"),
    t("pista_iniciais", { iniciais: <span translate="no">{p.iniciais}</span> }),
  ].map((texto, i) => ({ texto, titulo: t(`pista_titulo_${i + 1}`) }));
}

function Pistas({ pistas, abertas }) {
  const t = useTexto();
  return (
    <section className="painel" aria-labelledby="titulo-pistas">
      <h2 id="titulo-pistas" className="titulo-secao">
        {t("pistas")}
      </h2>
      <ol className="pistas">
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

function BotaoCompartilharDiario({ numeroDoDesafio, resultado }) {
  const t = useTexto();
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = setTimeout(() => setAviso(null), TEMPO_DO_AVISO);
    return () => clearTimeout(sumir);
  }, [aviso]);

  async function aoClicar() {
    const placar = resultado.acertou ? `${resultado.palpites.length}/${PALPITES}` : `X/${PALPITES}`;
    const texto = `${t("quem_fez_titulo")} #${numeroDoDesafio} · ${placar}\n${quadradinhos(resultado)}`;
    const deu = await compartilhar({ texto, link: linkDoDiario(JOGO) });
    if (deu === "copiado" || deu === "falhou") setAviso(deu);
  }

  return (
    <>
      <button className={`botao botao-principal botao-compartilhar ${aviso ? `aviso-${aviso}` : ""}`} onClick={aoClicar}>
        {aviso === "copiado" ? t("copiado") : aviso === "falhou" ? t("nao_copiou") : t("compartilhar_resultado")}
      </button>
      <span className="visualmente-oculto" role="status">
        {aviso === "copiado" ? t("copiado_aviso") : aviso === "falhou" ? t("nao_copiou") : ""}
      </span>
    </>
  );
}

function Resultado({ desafio, resultado, nome, numeroDoDesafio, numeros }) {
  const t = useTexto();
  const idioma = useIdioma();
  const p = desafio.pistas;
  const [nosso, deles] = p.placar;
  const casa = p.em_casa ? `${p.time.sigla} ${nosso} x ${deles} ${p.rival.sigla}` : `${p.time.sigla} ${nosso} @ ${deles} ${p.rival.sigla}`;
  return (
    <section className={`painel diario-resultado ${resultado.acertou ? "acertou" : "errou"}`} aria-live="polite">
      <p className="diario-veredito">
        {resultado.acertou ? t("acertou_em", { n: resultado.palpites.length }) : t("nao_foi_dessa_vez")}
      </p>
      <p className="diario-resposta">
        {t("era_ele", { nome: <strong translate="no">{nome}</strong> })}
      </p>
      <p className="diario-jogo">
        {dataPorExtenso(p.data, idioma)} · {t(p.playoffs ? "playoffs" : "temporada_regular")} ·{" "}
        <span translate="no">{casa}</span>
      </p>
      <p className="diario-quadradinhos" aria-hidden="true">
        {quadradinhos(resultado)}
      </p>
      <div className="acoes">
        <BotaoCompartilharDiario numeroDoDesafio={numeroDoDesafio} resultado={resultado} />
      </div>
      <dl className="diario-numeros">
        {[
          ["sequencia", numeros.sequencia],
          ["melhor_sequencia", numeros.melhor],
          ["jogados", numeros.jogados],
          ["acertos", numeros.acertos],
        ].map(([chave, n]) => (
          <div key={chave}>
            <dt>{t(`diario_${chave}`)}</dt>
            <dd className="placar-numero">{n}</dd>
          </div>
        ))}
      </dl>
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

  function palpitar(id) {
    if (resultado.terminou) return;
    const palpites = [...resultado.palpites, id];
    const acertou = id === desafio.jogador;
    const novo = { ...progresso, [n]: { palpites, acertou, terminou: acertou || palpites.length >= PALPITES } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("quem_fez_titulo")}</h1>
          </div>
          <button className="botao botao-discreto" onClick={() => setRegras(true)}>
            {t("como_jogar")}
          </button>
        </header>

        {!desafio ? (
          <div className="aviso">
            <p>{n < 1 ? t("diario_ainda_nao", { data: dataPorExtenso(dados.inicio, idioma) }) : t("diario_acabou")}</p>
          </div>
        ) : (
          <>
            <Linha linha={desafio.linha} />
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
              </section>
            )}
            <Palpites palpites={resultado.palpites} resposta={desafio.jogador} nomes={nomes} />
            <Pistas pistas={textosDasPistas(desafio.pistas, t)} abertas={abertas} />
          </>
        )}
      </main>
      <Rodape>{t("rodape_diario")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}
