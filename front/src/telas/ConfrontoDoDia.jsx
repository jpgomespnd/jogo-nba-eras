import { useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { Nome } from "../componentes/Nome.jsx";
import { linkDaSerie } from "../compartilhar.js";
import { campanha, numero, rotuloDaEra } from "../formato.js";
import { useTexto } from "../idioma.js";
import { useCoresDosTimes } from "../visual.js";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import {
  JOGO_CONFRONTO as JOGO,
  PLACARES,
  PONTOS,
  conferir,
  quadradinhosDosJogos,
  textoDoPlacar,
  vencedorDoJogo,
  vitorias,
} from "../diarios/confronto.js";
import Contagem from "../diarios/Contagem.jsx";
import { carregarConfronto, carregarIndiceDoConfronto } from "../diarios/dados.js";
import Numeros from "../diarios/Numeros.jsx";
import Regras from "../diarios/Regras.jsx";
import "../diarios/diarios.css";

const CHAVE_REGRAS_VISTAS = "jogo-nba-eras:diario:confronto:regras";
const VAZIO = { serie: null, mvp: null, jogos: [], comecou: false, terminou: false };
const LIDERES = ["PTS", "REB", "AST"];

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
      <ul className="confronto-destaques" aria-label={t("confronto_cestinhas")}>
        {porPontos(time.jogadores)
          .slice(0, 3)
          .map((j) => (
            <li key={j.id}>
              <Nome>{j.nome}</Nome> <span className="placar-numero">{j.pts === null ? "—" : numero(j.pts, 1)}</span>
            </li>
          ))}
      </ul>
    </article>
  );
}

function PlacarDaSerie({ dia, ate }) {
  const t = useTexto();
  const v = vitorias(dia.serie.jogos, ate);
  return (
    <div className="placar-serie confronto-placar" aria-live="polite">
      <span className={`placar-serie-time led lado-a ${v.a > v.b ? "aceso" : ""}`} translate="no">
        {dia.a.sigla}
      </span>
      <span className="placar-numero placar-serie-numero" aria-label={t("confronto_placar_aria", { a: v.a, b: v.b })}>
        {v.a}-{v.b}
      </span>
      <span className={`placar-serie-time led lado-b ${v.b > v.a ? "aceso" : ""}`} translate="no">
        {dia.b.sigla}
      </span>
    </div>
  );
}

// Antes da série: quem vence e em quantos jogos, e quem será o MVP.
function PalpiteAntes({ dia, palpite, aoMudar, aoComecar }) {
  const t = useTexto();
  const sigla = (lado) => dia[lado].sigla;
  const pronto = palpite.serie && palpite.mvp;
  return (
    <>
      <fieldset className="painel confronto-escolha">
        <legend className="titulo-secao">{t("confronto_quem_vence")}</legend>
        <div className="confronto-placares">
          {["a", "b"].map((lado) => (
            <div key={lado} className={`confronto-placares-lado lado-${lado}`}>
              <span className="confronto-placares-sigla" translate="no">
                {sigla(lado)}
              </span>
              {PLACARES.filter((p) => p.lado === lado).map((p) => {
                const escolhido = palpite.serie?.lado === p.lado && palpite.serie?.jogos === p.jogos;
                return (
                  <button
                    key={p.jogos}
                    type="button"
                    className={`botao confronto-opcao ${escolhido ? "escolhido" : ""}`}
                    aria-pressed={escolhido}
                    aria-label={t("confronto_vence_por", { time: sigla(lado), placar: textoDoPlacar(p) })}
                    onClick={() => aoMudar({ serie: p })}
                  >
                    {textoDoPlacar(p)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="painel confronto-escolha">
        <legend className="titulo-secao">{t("confronto_quem_mvp")}</legend>
        <p className="confronto-ajuda">{t("confronto_mvp_ajuda")}</p>
        <div className="confronto-mvps">
          {["a", "b"].map((lado) => (
            <ul key={lado} className={`confronto-mvp-lista lado-${lado}`} aria-label={dia[lado].nome}>
              {porPontos(dia[lado].jogadores).map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    className={`confronto-mvp ${palpite.mvp === j.id ? "escolhido" : ""}`}
                    aria-pressed={palpite.mvp === j.id}
                    onClick={() => aoMudar({ mvp: j.id })}
                  >
                    <span translate="no">{j.nome}</span>
                    <small>
                      <span translate="no">{sigla(lado)}</span>
                      {j.pts !== null && <> · {t("confronto_ppg", { pts: numero(j.pts, 1) })}</>}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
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

function CartaoDoJogo({ dia, jogo, indice, palpite }) {
  const t = useTexto();
  const vencedor = vencedorDoJogo(jogo);
  const acertou = palpite === vencedor;
  const ot = jogo.prorrogacoes ? (jogo.prorrogacoes === 1 ? t("prorrogacao") : t("prorrogacoes", { n: jogo.prorrogacoes })) : null;
  return (
    <article className="cartao-jogo confronto-jogo" aria-label={t("jogo_n", { n: indice + 1 })}>
      <div className="cartao-topo">
        <span>{t("jogo_n", { n: indice + 1 })}</span>
        <span className={`confronto-acerto ${acertou ? "certo" : "errado"}`}>
          {acertou ? t("confronto_palpite_certo") : t("confronto_palpite_errado")}
        </span>
      </div>
      <div className="placar">
        <div className={`placar-lado lado-a ${vencedor === "a" ? "vencedor" : ""}`}>
          <span className={`placar-sigla led ${vencedor === "a" ? "aceso" : ""}`} translate="no">
            {dia.a.sigla}
          </span>
          <span className="placar-numero placar-grande">{jogo.pts_a}</span>
        </div>
        <span className="placar-final">{ot ? `${t("final")}/${ot}` : t("final")}</span>
        <div className={`placar-lado lado-b ${vencedor === "b" ? "vencedor" : ""}`}>
          <span className="placar-numero placar-grande">{jogo.pts_b}</span>
          <span className={`placar-sigla led ${vencedor === "b" ? "aceso" : ""}`} translate="no">
            {dia.b.sigla}
          </span>
        </div>
      </div>
      {jogo.cesta && (
        <p className="confronto-cesta">
          <span className="selo-game-winner">{t(`selo_${jogo.cesta.tipo}`)}</span>{" "}
          {t("confronto_cesta", { jogador: <Nome>{jogo.cesta.jogador}</Nome>, relogio: jogo.cesta.relogio })}
        </p>
      )}
      <table className="lideres">
        <caption className="rotulo">{t("lideres_do_jogo")}</caption>
        <tbody>
          {LIDERES.map((chave) => {
            const [[na, va], [nb, vb]] = jogo.lideres.map((l) => l[chave]);
            return (
              <tr key={chave}>
                <td className="lider-a">
                  <Nome>{na}</Nome> <b className="placar-numero">{va}</b>
                </td>
                <th scope="row">{chave}</th>
                <td className="lider-b">
                  <b className="placar-numero">{vb}</b> <Nome>{nb}</Nome>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}

// Durante a série: palpite no próximo jogo, que aparece assim que o palpite é dado.
function PalpiteDoJogo({ dia, indice, aoPalpitar }) {
  const t = useTexto();
  return (
    <section className="painel confronto-proximo" aria-labelledby="titulo-proximo">
      <h2 id="titulo-proximo" className="titulo-secao">
        {t("confronto_quem_vence_jogo", { n: indice + 1 })}
      </h2>
      <div className="confronto-dois">
        {["a", "b"].map((lado) => (
          <button key={lado} className={`botao botao-principal confronto-lado lado-${lado}`} onClick={() => aoPalpitar(lado)}>
            <span translate="no">{dia[lado].sigla}</span>
          </button>
        ))}
      </div>
    </section>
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

function Resultado({ dia, palpite, numeroDoDia, numeros }) {
  const t = useTexto();
  const { acertos, pontos } = conferir(dia, palpite);
  const s = dia.serie;
  const v = vitorias(s.jogos);
  const marca = (ok) => (ok ? "✅" : "❌");
  const linhas = [
    ["confronto_item_vencedor", acertos.vencedor, PONTOS.vencedor],
    ["confronto_item_placar", acertos.placar, PONTOS.placar],
    ["confronto_item_mvp", acertos.mvp, PONTOS.mvp],
  ];
  const texto =
    `${t("confronto_titulo")} #${numeroDoDia} · ${pontos}/100\n` +
    `${t("confronto_item_vencedor")} ${marca(acertos.vencedor)} ${t("confronto_item_placar")} ${marca(acertos.placar)} ` +
    `MVP ${marca(acertos.mvp)}\n${quadradinhosDosJogos(dia, palpite)}`;
  const link = linkDaSerie(
    { temporada_a: dia.a.temporada, time_a: dia.a.id, temporada_b: dia.b.temporada, time_b: dia.b.id, era: dia.era, mando: "neutro" },
    dia.semente,
  );
  return (
    <section className={`painel diario-resultado ${acertos.vencedor ? "acertou" : "errou"}`} aria-live="polite">
      <p className="diario-veredito">{t("confronto_pontos", { n: pontos })}</p>
      <p className="diario-resposta">
        {t("confronto_venceu", {
          time: <strong translate="no">{dia[s.vencedor].nome}</strong>,
          placar: s.vencedor === "a" ? `${v.a}-${v.b}` : `${v.b}-${v.a}`,
        })}
      </p>
      <p className="diario-jogo">
        {t("confronto_mvp_foi", {
          nome: <strong translate="no">{s.mvp.nome}</strong>,
          pts: numero(s.mvp.pts, 1),
          reb: numero(s.mvp.reb, 1),
          ast: numero(s.mvp.ast, 1),
        })}
      </p>
      <ul className="confronto-itens">
        {linhas.map(([chave, ok, vale]) => (
          <li key={chave} className={ok ? "certo" : "errado"}>
            <span>{t(chave)}</span>
            <span>{ok ? `+${vale}` : "0"}</span>
          </li>
        ))}
        <li className={acertos.jogos ? "certo" : "errado"}>
          <span>{t("confronto_item_jogos", { n: acertos.jogos, total: s.jogos.length })}</span>
          <span>+{Math.round((PONTOS.jogos * acertos.jogos) / s.jogos.length)}</span>
        </li>
      </ul>
      <p className="diario-quadradinhos" aria-hidden="true">
        {quadradinhosDosJogos(dia, palpite)}
      </p>
      <div className="acoes">
        <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
        <a className="botao" href={link}>
          {t("confronto_ver_no_simulador")}
        </a>
      </div>
      <Numeros numeros={numeros} acertos="confronto_series_certas" />
      <Contagem />
    </section>
  );
}

export default function ConfrontoDoDia() {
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

  const palpite = (n && progresso[n]) || VAZIO;

  function guardar(novo) {
    const tudo = { ...progresso, [n]: novo };
    setProgresso(tudo);
    salvarProgresso(JOGO, tudo);
  }

  function palpitarJogo(lado) {
    const jogos = [...palpite.jogos, lado];
    const terminou = jogos.length === dia.serie.jogos.length;
    const novo = { ...palpite, jogos, terminou };
    if (terminou) {
      const { acertos, pontos } = conferir(dia, novo);
      Object.assign(novo, { acertou: acertos.vencedor, pontos });
    }
    guardar(novo);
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
    const jogados = palpite.jogos.length;
    corpo = (
      <>
        <p className="confronto-contexto">
          {t("confronto_contexto", { era: rotuloDaEra(dia.era) })}
        </p>
        {palpite.comecou ? (
          <>
            <PlacarDaSerie dia={dia} ate={jogados} />
            <SeusPalpites dia={dia} palpite={palpite} />
            {palpite.terminou ? (
              <Resultado dia={dia} palpite={palpite} numeroDoDia={n} numeros={estatisticas(progresso, n)} />
            ) : (
              <PalpiteDoJogo key={jogados} dia={dia} indice={jogados} aoPalpitar={palpitarJogo} />
            )}
            <div className="confronto-jogos">
              {palpite.jogos
                .map((p, i) => <CartaoDoJogo key={i} dia={dia} jogo={dia.serie.jogos[i]} indice={i} palpite={p} />)
                .reverse()}
            </div>
          </>
        ) : (
          <>
            <div className="confronto-times">
              <CartaDoTime time={dia.a} lado="a" />
              <span className="confronto-x" aria-hidden="true">
                ×
              </span>
              <CartaDoTime time={dia.b} lado="b" />
            </div>
            <PalpiteAntes
              dia={dia}
              palpite={palpite}
              aoMudar={(mudanca) => guardar({ ...palpite, ...mudanca })}
              aoComecar={() => guardar({ ...palpite, comecou: true })}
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
