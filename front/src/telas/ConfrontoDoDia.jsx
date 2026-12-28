import { useEffect, useState } from "react";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { Nome } from "../componentes/Nome.jsx";
import { ERAS, campanha, numero, rotuloDaEra } from "../formato.js";
import { useTexto } from "../idioma.js";
import { useCoresDosTimes } from "../visual.js";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import { JOGO_CONFRONTO as JOGO, PONTOS, conferir, textoDoPlacar } from "../diarios/confronto.js";
import Contagem from "../diarios/Contagem.jsx";
import { carregarConfronto, carregarIndiceDoConfronto } from "../diarios/dados.js";
import Numeros from "../diarios/Numeros.jsx";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:confronto:regras";
// Os maiores pontuadores de cada time aparecem logo; o resto do elenco abre num botão.
const MVPS_VISIVEIS = 6;
const VAZIO = { serie: null, mvp: null, comecou: false, terminou: false };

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

const porPontos = (jogadores) => [...jogadores].sort((x, y) => (y.pts ?? 0) - (x.pts ?? 0));

function CartaDoTime({ time, lado }) {
  const t = useTexto();
  return (
    <article className={`confronto-time lado-${lado}`}>
      <p className="confronto-temporada">{time.temporada}</p>
      <h2 className="confronto-nome">
        <Nome>{time.nome}</Nome>
      </h2>
      <p className="confronto-campanha">
        {t("campanha_curta", { campanha: campanha(time) })}
        {time.campeao && <span className="selo-campeao">{t("confronto_campeao")}</span>}
      </p>
    </article>
  );
}

// O cartaz da luta: os dois times nas cores da camisa, com o selo "VS" carimbado no meio, e embaixo a faixa com a era
// em que a série é jogada, como o "onde e quando" de um pôster.
function Cartaz({ dia }) {
  const t = useTexto();
  return (
    <div className="confronto-times">
      <div className="confronto-duelo">
        <CartaDoTime time={dia.a} lado="a" />
        <span className="confronto-x" aria-hidden="true">
          VS
        </span>
        <CartaDoTime time={dia.b} lado="b" />
      </div>
      <p className="confronto-era">
        <span className="confronto-era-rotulo">{t("confronto_faixa_rotulo")}</span>{" "}
        <strong className="confronto-era-nome">{rotuloDaEra(dia.era)}</strong>{" "}
        <span className="confronto-era-detalhe">{t("confronto_faixa_detalhe")}</span>
      </p>
    </div>
  );
}

// A ficha, como na pesagem: os três cestinhas de cada time frente a frente, com foto.
function Ficha({ dia }) {
  const t = useTexto();
  const [a, b] = ["a", "b"].map((lado) => porPontos(dia[lado].jogadores).slice(0, 3));
  const jogador = (j, time, lado) =>
    j ? (
      <span className={`confronto-ficha-jogador lado-${lado}`}>
        <FotoDoJogador id={j.id} nome={j.nome} tamanho={28} time={time.id} temporada={time.temporada} />
        <span>
          <Nome>{j.nome}</Nome> <strong className="placar-numero">{j.pts === null ? "—" : numero(j.pts, 1)}</strong>
        </span>
      </span>
    ) : (
      <span />
    );
  return (
    <section className="painel confronto-ficha" aria-label={t("confronto_cestinhas")}>
      <p className="titulo-secao">{t("confronto_cestinhas")}</p>
      <ol>
        {[0, 1, 2].map((i) => (
          <li key={i}>
            {jogador(a[i], dia.a, "a")}
            <span className="confronto-ficha-rotulo">{i + 1}º</span>
            {jogador(b[i], dia.b, "b")}
          </li>
        ))}
      </ol>
    </section>
  );
}

// A faixa dos placares, de 4-0 para A até 0-4 (4-0 para B), com a cor de cada time mais forte nas pontas.
const FAIXA = [
  ...[4, 5, 6, 7].map((jogos) => ({ lado: "a", jogos })),
  ...[7, 6, 5, 4].map((jogos) => ({ lado: "b", jogos })),
];
const textoNaFaixa = (p) => (p.lado === "a" ? textoDoPlacar(p) : `${p.jogos - 4}-4`);

// Antes da série: quem vence e em quantos jogos, e quem será o MVP.
function PalpiteAntes({ dia, palpite, aoMudar, aoComecar }) {
  const t = useTexto();
  const sigla = (lado) => dia[lado].sigla;
  const pronto = palpite.serie && palpite.mvp;
  const escondido = (lado) => porPontos(dia[lado].jogadores).slice(MVPS_VISIVEIS);
  const [elencoTodo, setElencoTodo] = useState(() =>
    ["a", "b"].some((lado) => escondido(lado).some((j) => j.id === palpite.mvp)),
  );
  const temMais = ["a", "b"].some((lado) => escondido(lado).length > 0);
  return (
    <>
      <fieldset className="painel confronto-escolha">
        <legend className="titulo-secao">{t("confronto_quem_vence")}</legend>
        <div className="confronto-faixa-siglas" aria-hidden="true">
          <span className="lado-a" translate="no">
            {sigla("a")}
          </span>
          <span className="lado-b" translate="no">
            {sigla("b")}
          </span>
        </div>
        <div className="confronto-faixa">
          {FAIXA.map((p) => {
            const escolhido = palpite.serie?.lado === p.lado && palpite.serie?.jogos === p.jogos;
            return (
              <button
                key={`${p.lado}${p.jogos}`}
                type="button"
                className={`confronto-opcao lado-${p.lado} jogos-${p.jogos} ${escolhido ? "escolhido" : ""}`}
                aria-pressed={escolhido}
                aria-label={t("confronto_vence_por", { time: sigla(p.lado), placar: textoDoPlacar(p) })}
                onClick={() => aoMudar({ serie: p })}
              >
                {textoNaFaixa(p)}
              </button>
            );
          })}
        </div>
        {palpite.serie && (
          <p className="confronto-ajuda">
            {t("confronto_palpite_em", {
              time: <Nome>{sigla(palpite.serie.lado)}</Nome>,
              jogos: palpite.serie.jogos,
              pontos: PONTOS.placar,
            })}
          </p>
        )}
      </fieldset>

      <fieldset className="painel confronto-escolha confronto-escolha-mvp">
        <legend className="titulo-secao">{t("confronto_quem_mvp")}</legend>
        <p className="confronto-ajuda">{t("confronto_mvp_ajuda")}</p>
        <div className="confronto-mvps">
          {["a", "b"].map((lado) => (
            <ul key={lado} className={`confronto-mvp-lista lado-${lado}`} aria-label={dia[lado].nome}>
              {porPontos(dia[lado].jogadores)
                .slice(0, elencoTodo ? undefined : MVPS_VISIVEIS)
                .map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    className={`confronto-mvp ${palpite.mvp === j.id ? "escolhido" : ""}`}
                    aria-pressed={palpite.mvp === j.id}
                    onClick={() => aoMudar({ mvp: j.id, nomeDoMvp: j.nome })}
                  >
                    <span className="foto-e-nome">
                      <FotoDoJogador id={j.id} nome={j.nome} tamanho={32} time={dia[lado].id} temporada={dia[lado].temporada} />
                      <span translate="no">{j.nome}</span>
                      {palpite.mvp === j.id && (
                        <span className="confronto-mvp-marca" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </span>
                    {j.pts !== null && <small>{t("confronto_ppg", { pts: numero(j.pts, 1) })}</small>}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
        {temMais && (
          <button type="button" className="botao botao-discreto" aria-expanded={elencoTodo} onClick={() => setElencoTodo(!elencoTodo)}>
            {t(elencoTodo ? "confronto_menos_jogadores" : "confronto_elenco_todo")}
          </button>
        )}
      </fieldset>

      <div className="acoes confronto-comecar">
        <button className="botao botao-principal" disabled={!pronto} onClick={aoComecar}>
          {t("confronto_comecar")}
        </button>
        {!pronto && <p className="confronto-ajuda">{t("confronto_falta")}</p>}
      </div>
    </>
  );
}

function SeusPalpites({ dia, palpite }) {
  const t = useTexto();
  const mvp = [...dia.a.jogadores, ...dia.b.jogadores].find((j) => j.id === palpite.mvp);
  return (
    <p className="confronto-seus">
      {t("confronto_seu_palpite", {
        time: <Nome>{dia[palpite.serie.lado].sigla}</Nome>,
        placar: textoDoPlacar(palpite.serie),
        mvp: <Nome>{mvp?.nome}</Nome>,
      })}
    </p>
  );
}

function DeNovo({ dia, aoRessimular }) {
  const t = useTexto();
  return (
    <section className="painel confronto-de-novo" aria-labelledby="titulo-de-novo">
      <h2 id="titulo-de-novo" className="titulo-secao">
        {t("confronto_de_novo_titulo")}
      </h2>
      <p className="confronto-de-novo-texto">{t("confronto_de_novo_texto")}</p>
      <button className="botao botao-principal" onClick={() => aoRessimular(dia, dia.era)}>
        {t("confronto_simular_de_novo")}
      </button>
      <p className="confronto-de-novo-rotulo">{t("confronto_outra_era")}</p>
      <div className="confronto-eras">
        {ERAS.filter((era) => era !== dia.era).map((era) => (
          <button key={era} className="botao" onClick={() => aoRessimular(dia, era)}>
            {rotuloDaEra(era)}
          </button>
        ))}
      </div>
    </section>
  );
}

function Resultado({ dia, palpite, numeroDoDia, numeros, aoAssistir }) {
  const t = useTexto();
  const r = palpite.resultado;
  const { acertos, pontos } = conferir(palpite, r, palpite.nomeDoMvp);
  const marca = (ok) => (ok ? "✅" : "❌");
  const linhas = [
    ["confronto_item_vencedor", acertos.vencedor, PONTOS.vencedor],
    ["confronto_item_placar", acertos.placar, PONTOS.placar],
    ["confronto_item_mvp", acertos.mvp, PONTOS.mvp],
  ];
  const texto =
    `${t("confronto_titulo")} #${numeroDoDia} · ${pontos}/100\n` +
    linhas.map(([chave, ok]) => `${t(chave)} ${marca(ok)}`).join(" ");
  return (
    <section className={`painel diario-resultado ${acertos.vencedor ? "acertou" : "errou"}`} aria-live="polite">
      <p className="diario-veredito">{t("confronto_pontos", { n: pontos })}</p>
      <p className="diario-resposta">
        {t("confronto_venceu", { time: <strong translate="no">{dia[r.lado].nome}</strong>, placar: textoDoPlacar(r) })}
      </p>
      <p className="diario-jogo">
        {t("confronto_mvp_foi", {
          nome: <strong translate="no">{r.mvp.nome}</strong>,
          pts: numero(r.mvp.pts, 1),
          reb: numero(r.mvp.reb, 1),
          ast: numero(r.mvp.ast, 1),
        })}
      </p>
      <ul className="confronto-itens">
        {linhas.map(([chave, ok, vale]) => (
          <li key={chave} className={ok ? "certo" : "errado"}>
            <span>{t(chave)}</span>
            <span>{ok ? `+${vale}` : "0"}</span>
          </li>
        ))}
      </ul>
      <div className="acoes">
        <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
        <button className="botao" onClick={aoAssistir}>
          {t("confronto_rever")}
        </button>
      </div>
      <Numeros numeros={numeros} acertos="confronto_series_certas" />
      <Contagem />
    </section>
  );
}

// aoAssistir(dia): abre a série do dia no simulador (o App guarda o resultado quando ela termina).
export default function ConfrontoDoDia({ aoAssistir, aoRessimular }) {
  const t = useTexto();
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  const [dia, setDia] = useState(undefined);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const [regras, setRegras] = useState(() => !jaViuAsRegras());

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    carregarIndiceDoConfronto()
      .then(setIndice)
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarConfronto(n)
      .then((d) => ativo && setDia(d))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [n, tentativa]);

  const cores = useCoresDosTimes(dia?.a, dia?.b);

  function fecharRegras() {
    marcarRegrasVistas();
    setRegras(false);
  }

  const regrasDoJogo = (
    <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
      <ul className="regras-lista">
        <li>{t("confronto_regra_1")}</li>
        <li>{t("confronto_regra_2")}</li>
        <li>{t("confronto_regra_3")}</li>
        <li>{t("confronto_regra_4", PONTOS)}</li>
      </ul>
    </Regras>
  );

  // Progresso da primeira versão (palpite jogo a jogo, sem o resultado do simulador): o dia recomeça.
  const salvo = n ? progresso[n] : null;
  const palpite = salvo && (!salvo.terminou || salvo.resultado) ? salvo : VAZIO;

  function guardar(novo) {
    const tudo = { ...progresso, [n]: novo };
    setProgresso(tudo);
    salvarProgresso(JOGO, tudo);
  }

  let corpo;
  if (dia === undefined) {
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
    corpo = (
      <>
        {/* Antes de começar, a era vai na faixa do cartaz; depois, nesta linha. */}
        {(palpite.terminou || palpite.comecou) && (
          <p className="confronto-contexto">{t("confronto_contexto", { era: rotuloDaEra(dia.era) })}</p>
        )}
        {palpite.terminou ? (
          <>
            <SeusPalpites dia={dia} palpite={palpite} />
            <Resultado
              dia={dia}
              palpite={palpite}
              numeroDoDia={n}
              numeros={estatisticas(progresso, n)}
              aoAssistir={() => aoAssistir(dia)}
            />
            <DeNovo dia={dia} aoRessimular={aoRessimular} />
          </>
        ) : palpite.comecou ? (
          <section className="painel confronto-andamento">
            <SeusPalpites dia={dia} palpite={palpite} />
            <p>{t("confronto_continuar_texto")}</p>
            <div className="acoes">
              <button className="botao botao-principal" onClick={() => aoAssistir(dia)}>
                {t("confronto_continuar")}
              </button>
            </div>
          </section>
        ) : (
          <>
            <Cartaz dia={dia} />
            <Ficha dia={dia} />
            <PalpiteAntes
              dia={dia}
              palpite={palpite}
              aoMudar={(mudanca) => guardar({ ...palpite, ...mudanca })}
              aoComecar={() => {
                guardar({ ...palpite, comecou: true });
                aoAssistir(dia);
              }}
            />
          </>
        )}
      </>
    );
  }

  return (
    <div className="tela" style={cores}>
      <Topo />
      <main className="conteudo diario confronto">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t("confronto_titulo")}</h1>
          </div>
          <button className="botao botao-discreto" onClick={() => setRegras(true)}>
            {t("como_jogar")}
          </button>
        </header>
        {corpo}
      </main>
      <Rodape>{t("rodape_confronto")}</Rodape>
      {regrasDoJogo}
    </div>
  );
}
