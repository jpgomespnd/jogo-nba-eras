import { useEffect, useMemo, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { numero } from "../formato.js";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarIndiceDoTop100, carregarJogadores, carregarTop100 } from "../diarios/dados.js";
import Numeros from "../diarios/Numeros.jsx";
import Regras from "../diarios/Regras.jsx";
import { ERROS, JOGO_TOP100 as JOGO, TAMANHOS, VAZIO_TOP100, pontuar, tamanhoDoDia } from "../diarios/top100.js";
import "../diarios/diarios.css";

const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:top100:regras";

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

// Título e subtítulo da lista do dia, montados nos dois idiomas a partir do tipo de lista.
function tituloDaLista(dia, t) {
  const estat = t(`top100_estat_${dia.estatistica}`);
  if (dia.tipo === "carreira") {
    return {
      titulo: t(dia.fase === "playoffs" ? "top100_carreira_playoffs" : "top100_carreira", { estat }),
      sub: dia.desde ? t("top100_desde_registro", { desde: dia.desde }) : t("top100_sub_carreira"),
    };
  }
  if (dia.tipo === "franquia") {
    return {
      titulo: t("top100_franquia", { estat, time: <span translate="no">{dia.time.nome}</span> }),
      sub: t("top100_sub_franquia", { desde: dia.desde ?? "1970-71" }),
    };
  }
  return { titulo: t("top100_temporada", { estat, temporada: dia.temporada }), sub: t("top100_sub_temporada") };
}

function Grade({ dia, lista, acertos, terminou }) {
  const t = useTexto();
  const achados = new Set(acertos);
  const sigla = t(`top100_sigla_${dia.estatistica}`);
  return (
    <ol className="top100-grade" aria-label={t("top100_a_lista")}>
      {lista.map(([id, nome, valor], i) => {
        const achou = achados.has(id);
        const classe = achou ? "achado" : terminou ? "faltou" : "vazio";
        return (
          <li key={id} className={`top100-item ${classe}`}>
            <span className="top100-posicao">{i + 1}</span>
            {achou || terminou ? (
              <>
                <span className="top100-nome" translate="no">
                  {nome}
                </span>
                <span className="top100-valor placar-numero">
                  {numero(valor)} <small>{sigla}</small>
                </span>
              </>
            ) : (
              <span className="visualmente-oculto">{t("top100_vazio")}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Placar({ acertos, total, erros, pontos }) {
  const t = useTexto();
  return (
    <dl className="top100-placar">
      <div>
        <dt>{t("top100_achados")}</dt>
        <dd className="placar-numero">{acertos}/{total}</dd>
      </div>
      <div>
        <dt>{t("top100_pontos")}</dt>
        <dd className="placar-numero">{numero(pontos)}</dd>
      </div>
      <div>
        <dt>{t("top100_erros")}</dt>
        <dd className="top100-erros" aria-label={t("top100_erros_aria", { n: erros, total: ERROS })}>
          {Array.from({ length: ERROS }, (_, i) => (
            <span key={i} className={i < erros ? "usado" : undefined} aria-hidden="true">
              ✗
            </span>
          ))}
        </dd>
      </div>
    </dl>
  );
}

// Depois do fim: a mesma lista nos outros tamanhos, com o resultado dos que já foram jogados.
function OutrosTamanhos({ principal, tamanhoPrincipal, atual, aoAbrir }) {
  const t = useTexto();
  return (
    <fieldset className="painel top100-tamanhos top100-outros">
      <legend className="visualmente-oculto">{t("top100_outros_tamanhos")}</legend>
      <p className="top100-outros-titulo" aria-hidden="true">
        {t("top100_outros_tamanhos")}
      </p>
      <div>
        {TAMANHOS.map((opcao) => {
          const rodada = opcao === tamanhoPrincipal ? principal : principal.extras?.[opcao];
          return (
            <button
              key={opcao}
              type="button"
              className="botao"
              aria-pressed={opcao === atual}
              onClick={() => aoAbrir(opcao)}
            >
              <span>Top {opcao}</span>
              {rodada && (
                <small className="placar-numero">
                  {rodada.acertos.length}/{opcao}
                </small>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function Top100() {
  const t = useTexto();
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  const [jogadores, setJogadores] = useState(null);
  const [dia, setDia] = useState(undefined);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [regras, setRegras] = useState(() => !jaViuAsRegras());
  const [ultimo, setUltimo] = useState(null);

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    Promise.all([carregarIndiceDoTop100(), carregarJogadores()])
      .then(([i, j]) => {
        setIndice(i);
        setJogadores(j);
      })
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarTop100(n)
      .then((d) => ativo && setDia(d))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [n, tentativa]);

  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const principal = (n && progresso[n]) || VAZIO_TOP100;
  // Listas de franquia: quem joga escolhe o tamanho (top 10, 25, 50 ou 100); as da liga são sempre top 100.
  const tamanhoPrincipal = dia ? tamanhoDoDia(dia, principal) : null;
  // Rodada extra: depois de terminar o dia, a mesma lista em outro tamanho. Fica guardada à parte, em extras,
  // e não mexe na sequência nem no recorde (quem joga já viu respostas).
  const extra = principal.terminou && principal.aberto !== tamanhoPrincipal ? principal.aberto : undefined;
  const estado = extra ? (principal.extras?.[extra] ?? VAZIO_TOP100) : principal;
  const tamanho = extra ?? tamanhoPrincipal;
  const lista = useMemo(() => (dia && tamanho ? dia.lista.slice(0, tamanho) : []), [dia, tamanho]);
  const posicoes = useMemo(() => new Map(lista.map(([id], i) => [id, i + 1])), [lista]);
  const pontos = pontuar(lista, estado.acertos);

  function guardar(novo) {
    const doDia = extra ? { ...principal, extras: { ...principal.extras, [extra]: novo } } : novo;
    const tudo = { ...progresso, [n]: doDia };
    setProgresso(tudo);
    salvarProgresso(JOGO, tudo);
  }

  function terminar(novo) {
    // "acertou" conta para a sequência: todo dia jogado até o fim mantém a sequência.
    return { ...novo, tamanho, terminou: true, acertou: true, pontos: pontuar(lista, novo.acertos) };
  }

  function palpitar(id) {
    if (estado.terminou) return;
    const posicao = posicoes.get(id);
    let novo = posicao
      ? { ...estado, acertos: [...estado.acertos, id] }
      : { ...estado, erros: [...estado.erros, id] };
    if (novo.erros.length >= ERROS || novo.acertos.length === lista.length) novo = terminar(novo);
    setUltimo({ id, posicao });
    guardar(novo);
  }

  function abrirTamanho(opcao) {
    const tudo = { ...progresso, [n]: { ...principal, aberto: opcao } };
    setUltimo(null);
    setProgresso(tudo);
    salvarProgresso(JOGO, tudo);
  }

  function fecharRegras() {
    marcarRegrasVistas();
    setRegras(false);
  }

  const regrasDoJogo = (
    <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
      <ul className="regras-lista">
        <li>{t("top100_regra_1")}</li>
        <li>{t("top100_regra_2")}</li>
        <li>{t("top100_regra_3", { n: ERROS })}</li>
        <li>{t("top100_regra_4")}</li>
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
    const { titulo, sub } = tituloDaLista(dia, t);
    const tentados = [...estado.acertos, ...estado.erros];
    const textoDoResultado =
      `${t("top100_titulo")} #${n} · Top ${tamanho} · ${estado.acertos.length}/${tamanho} · ${numero(pontos)} ${t("top100_pts")}\n` +
      `${tituloDaListaTexto(dia, t)}\n${"❌".repeat(estado.erros.length)}`;
    corpo = (
      <>
        <section className="painel top100-desafio" aria-labelledby="titulo-lista">
          <h2 id="titulo-lista" className="top100-lista-titulo">
            {titulo}
          </h2>
          <p className="confronto-ajuda">{sub}</p>
          {!tamanho ? (
            <fieldset className="top100-tamanhos">
              <legend>{t("top100_escolha_tamanho")}</legend>
              <div>
                {TAMANHOS.map((opcao) => (
                  <button key={opcao} type="button" className="botao" onClick={() => guardar({ ...estado, tamanho: opcao })}>
                    Top {opcao}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <Placar acertos={estado.acertos.length} total={tamanho} erros={estado.erros.length} pontos={pontos} />
          )}
          {extra && <p className="confronto-ajuda">{t("top100_extra_aviso")}</p>}
          {tamanho && !estado.terminou && (
            <>
              <BuscaJogador key={tamanho} jogadores={jogadores} aoEscolher={palpitar} ignorar={tentados} />
              <p className="top100-ultimo" role="status">
                {ultimo &&
                  (ultimo.posicao
                    ? t("top100_achou", {
                        nome: <strong translate="no">{nomes.get(ultimo.id)}</strong>,
                        n: ultimo.posicao,
                      })
                    : t("top100_nao_esta", { nome: <strong translate="no">{nomes.get(ultimo.id)}</strong> }))}
              </p>
              <button className="botao botao-discreto" onClick={() => guardar(terminar(estado))}>
                {t("top100_desistir")}
              </button>
            </>
          )}
          {estado.erros.length > 0 && (
            <p className="top100-errados">
              {t("top100_fora")}{" "}
              {estado.erros.map((id, i) => (
                <span key={id} translate="no">
                  {i > 0 && ", "}
                  {nomes.get(id)}
                </span>
              ))}
            </p>
          )}
        </section>

        {estado.terminou && (
          <section className="painel diario-resultado acertou" aria-live="polite">
            <p className="diario-veredito">{t("top100_resultado", { n: estado.acertos.length, pontos: numero(pontos) })}</p>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={textoDoResultado} />
            </div>
            {!extra && <Numeros numeros={recordes(progresso, n)} acertos="top100_recorde" />}
            <Contagem />
          </section>
        )}

        {principal.terminou && (
          <OutrosTamanhos principal={principal} tamanhoPrincipal={tamanhoPrincipal} atual={tamanho} aoAbrir={abrirTamanho} />
        )}

        {tamanho && <Grade dia={dia} lista={lista} acertos={estado.acertos} terminou={estado.terminou} />}
      </>
    );
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario diario-largo top100">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("top100_titulo")}</h1>
          </div>
          <button className="botao botao-discreto" onClick={() => setRegras(true)}>
            {t("como_jogar")}
          </button>
        </header>
        {corpo}
      </main>
      <Rodape>{t("rodape_top100")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}

// O título em texto puro (sem os <span> dos nomes), para o compartilhar.
function tituloDaListaTexto(dia, t) {
  const estat = t(`top100_estat_${dia.estatistica}`);
  if (dia.tipo === "carreira") return t(dia.fase === "playoffs" ? "top100_carreira_playoffs" : "top100_carreira", { estat });
  if (dia.tipo === "franquia") return t("top100_franquia", { estat, time: dia.time.nome });
  return t("top100_temporada", { estat, temporada: dia.temporada });
}

// Sequência e dias jogados de estatisticas; no lugar dos acertos, a maior pontuação.
function recordes(progresso, n) {
  const base = estatisticas(progresso, n);
  const recorde = Math.max(0, ...Object.values(progresso).map((r) => (r?.terminou ? (r.pontos ?? 0) : 0)));
  return { ...base, acertos: numero(recorde) };
}
