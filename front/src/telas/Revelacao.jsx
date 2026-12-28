import { api, usePedido } from "../api.js";
import FotoDoJogador from "../componentes/FotoDoJogador.jsx";
import BotaoCompartilhar from "../componentes/BotaoCompartilhar.jsx";
import { Nome } from "../componentes/Nome.jsx";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { comSinal, numero, porcento, rotuloDaEra } from "../formato.js";
import { useTexto } from "../idioma.js";
import { useCoresDosTimes } from "../visual.js";

const RESULTADOS = ["4-0", "4-1", "4-2", "4-3"];
// Campo de /revelar e formato; o nome de cada linha vem do dicionário (estilo_<campo>).
const ESTILOS = [
  ["ritmo", (v) => numero(v, 1)],
  ["efg", (v) => porcento(v, 1)],
  ["volume_de_3", (v) => porcento(v)],
  ["desperdicios", (v) => porcento(v, 1)],
  ["rebote_ofensivo", (v) => porcento(v)],
  ["lances_livres", (v) => numero(v, 2)],
  ["efg_cedido", (v) => porcento(v, 1)],
  ["desperdicios_forcados", (v) => porcento(v, 1)],
  ["rebote_defensivo", (v) => porcento(v)],
  ["forca_extra", (v) => comSinal(v)],
];

// Médias de cada jogador na série, a partir dos box scores.
function lideresDaSerie(jogos, lado) {
  const soma = new Map();
  for (const jogo of jogos) {
    for (const l of jogo[`box_${lado}`]) {
      const s = soma.get(l.Jogador) ?? { jogador: l.Jogador, jogos: 0, PTS: 0, REB: 0, AST: 0 };
      s.jogos += 1;
      s.PTS += l.PTS;
      s.REB += l.REB;
      s.AST += l.AST;
      soma.set(l.Jogador, s);
    }
  }
  return [...soma.values()]
    .map((s) => ({ ...s, PTS: s.PTS / s.jogos, REB: s.REB / s.jogos, AST: s.AST / s.jogos }))
    .sort((x, y) => y.PTS - x.PTS)
    .slice(0, 3);
}

// aoVoltarAoDiario: só quando a série é a do Confronto do Dia (aí o primeiro botão leva aos pontos).
export default function Revelacao({ confronto, serie, aoNovaSerie, aoOutraEra, aoTrocarTimes, aoVoltarAoDiario }) {
  const cores = useCoresDosTimes(serie.time_a, serie.time_b);
  const t = useTexto();
  const { dados: chances, erro, tentarDeNovo } = usePedido(api.revelar, JSON.stringify(confronto));

  const { time_a: a, time_b: b, jogos } = serie;
  const ultimo = jogos.at(-1);
  const lado = serie.vencedor;
  const vencedor = lado === "a" ? a : b;
  const perdedor = lado === "a" ? b : a;
  const resultado = `4-${Math.min(ultimo.vitorias_a, ultimo.vitorias_b)}`;
  const media = (campo) => jogos.reduce((t, j) => t + j[campo], 0) / jogos.length;

  return (
    <div className="tela" style={cores}>
      <Topo>
        <span className="topo-info">{t("serie_encerrada", { era: rotuloDaEra(serie.era) })}</span>
      </Topo>
      <main className="conteudo revelacao">
        <div className="revelacao-topo">
        <header className={`cartao-resultado lado-${lado}`}>
          <p className="cartao-resultado-rotulo">{t("resultado_da_serie")}</p>
          <h1 className="revelacao-titulo">
            <span className="resultado-placar placar-numero">{resultado.replace("-", "–")}</span>
            <span className="resultado-linha">
              {t("venceu_sobre", {
                vencedor: <><Nome>{vencedor.nome}</Nome> {vencedor.temporada}</>,
                perdedor: <><Nome>{perdedor.nome}</Nome> {perdedor.temporada}</>,
              })}
            </span>
          </h1>
          <p className="revelacao-sub">
            {t("jogos_na_era", { n: jogos.length, era: <span className="era-rotulo">{rotuloDaEra(serie.era)}</span> })}
          </p>
          <p className="cartao-resultado-assinatura">
            <span translate="no">What If Hoops</span>
            <span>{t("uma_serie")}</span>
          </p>
        </header>

        <ol className="faixa-resultados" aria-label={t("jogos_da_serie")}>
          {jogos.map((j) => {
            const venceuA = j.pts_a > j.pts_b;
            return (
              <li key={j.numero} className={`lado-${venceuA ? "a" : "b"}`}>
                <span>{t("jogo_n", { n: j.numero })}</span>
                <b className="placar-numero">
                  <Nome>{venceuA ? a.sigla : b.sigla}</Nome> {Math.max(j.pts_a, j.pts_b)}-{Math.min(j.pts_a, j.pts_b)}
                </b>
              </li>
            );
          })}
        </ol>

        {serie.mvp && (
          <section className={`painel mvp lado-${lado}`} aria-label={t("mvp")}>
            <p className="titulo-secao">{t("mvp")}</p>
            <div className="foto-e-nome mvp-com-foto">
              <FotoDoJogador nome={serie.mvp.jogador} tamanho={64} time={vencedor.id} temporada={vencedor.temporada} />
              <p className="mvp-nome">
                <Nome>{serie.mvp.jogador}</Nome> <span className="mvp-sigla" translate="no">{vencedor.sigla}</span>
              </p>
            </div>
            <p className="mvp-numeros">
              <span><b className="placar-numero">{numero(serie.mvp.pontos, 1)}</b> PTS</span>
              <span><b className="placar-numero">{numero(serie.mvp.rebotes, 1)}</b> REB</span>
              <span><b className="placar-numero">{numero(serie.mvp.assistencias, 1)}</b> AST</span>
              <span className="rotulo">{t("por_jogo")}</span>
            </p>
          </section>
        )}
        </div>

        {!chances ? (
          <Aviso erro={erro} aoTentar={tentarDeNovo}>
            {t("simulando")}
          </Aviso>
        ) : (
          <>
            <Zebrometro chances={chances} lado={lado} vencedor={vencedor} a={a} b={b} t={t} />
            <div className="revelacao-grade">
              <Distribuicao chances={chances} a={a} b={b} lado={lado} resultado={resultado} t={t} />
              <section className="painel">
                <h2 className="titulo-secao">{t("placar_medio")}</h2>
                <div className="comparacao">
                  <span className="lado-a" translate="no">{a.sigla}</span>
                  <span>{t("em_n_series", { n: numero(chances.simulacoes) })}</span>
                  <span className="lado-b" translate="no">{b.sigla}</span>
                  <b className="placar-numero">{numero(chances.media_pts_a, 1)}</b>
                  <span />
                  <b className="placar-numero">{numero(chances.media_pts_b, 1)}</b>
                  <b className="placar-numero">{numero(media("pts_a"), 1)}</b>
                  <span>{t("esta_serie")}</span>
                  <b className="placar-numero">{numero(media("pts_b"), 1)}</b>
                </div>
                <p className="nota">{t("duracao_media", { n: numero(chances.jogos_medios, 1) })}</p>
              </section>
            </div>

            <section className="painel">
              <h2 className="titulo-secao">{t("como_joga", { era: <span className="era-rotulo">{rotuloDaEra(serie.era)}</span> })}</h2>
              <div className="tabela-rolavel">
                <table className="estilos">
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="visualmente-oculto">{t("estatistica")}</span>
                      </th>
                      <th scope="col" className="lado-a">
                        <Nome>{a.sigla}</Nome> {a.temporada}
                      </th>
                      <th scope="col" className="lado-b">
                        <Nome>{b.sigla}</Nome> {b.temporada}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ESTILOS.map(([campo, formato]) => (
                      <tr key={campo}>
                        <th scope="row">{t(`estilo_${campo}`)}</th>
                        <td className="placar-numero">{formato(chances.estilos.a[campo])}</td>
                        <td className="placar-numero">{formato(chances.estilos.b[campo])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <section className="painel">
          <h2 className="titulo-secao">{t("quem_carregou")}</h2>
          <div className="lideres-serie">
            {[
              ["a", a],
              ["b", b],
            ].map(([l, time]) => (
              <table key={l}>
                <caption className={`faixa-${l}`}>
                  {t("por_jogo_do_time", { time: <><Nome>{time.sigla}</Nome> {time.temporada}</> })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t("jogador")}</th>
                    <th scope="col">PTS</th>
                    <th scope="col">REB</th>
                    <th scope="col">AST</th>
                  </tr>
                </thead>
                <tbody>
                  {lideresDaSerie(jogos, l).map((s) => (
                    <tr key={s.jogador}>
                      <th scope="row">
                        <Nome>{s.jogador}</Nome>
                      </th>
                      <td className="placar-numero">{numero(s.PTS, 1)}</td>
                      <td className="placar-numero">{numero(s.REB, 1)}</td>
                      <td className="placar-numero">{numero(s.AST, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </section>

        <div className="acoes acoes-fim">
          {aoVoltarAoDiario && (
            <button className="botao botao-principal" onClick={aoVoltarAoDiario}>
              {t("confronto_ver_pontos")}
            </button>
          )}
          <button className={`botao ${aoVoltarAoDiario ? "" : "botao-principal"}`} onClick={aoNovaSerie}>
            {t("jogar_de_novo")}
          </button>
          <BotaoCompartilhar serie={serie} />
          <button className="botao" onClick={aoOutraEra}>
            {t("outra_era")}
          </button>
          <button className="botao" onClick={aoTrocarTimes}>
            {t("trocar_times")}
          </button>
        </div>
      </main>
      <Rodape>{t("rodape_revelacao")}</Rodape>
    </div>
  );
}

function Zebrometro({ chances, lado, vencedor, a, b, t }) {
  const chance = lado === "a" ? chances.chance_a : chances.chance_b;
  const zebra = chance < 0.5;
  return (
    <section className={`zebrometro ${zebra ? "zebra" : "logica"}`}>
      <p className="zebrometro-veredito">{zebra ? t("zebra") : t("logica")}</p>
      <p>
        {zebra
          ? t("era_zebra", { time: <Nome>{vencedor.nome}</Nome>, chance: porcento(chance) })
          : t("era_favorito", { time: <Nome>{vencedor.nome}</Nome>, chance: porcento(chance) })}
      </p>
      <div
        className="medidor"
        role="img"
        aria-label={t("chances", { a: porcento(chances.chance_a), b: porcento(chances.chance_b) })}
      >
        <span className="medidor-a" style={{ width: `${100 * chances.chance_a}%` }}>
          <small translate="no">{a.sigla}</small> {porcento(chances.chance_a)}
        </span>
        <span className="medidor-b">
          {porcento(chances.chance_b)} <small translate="no">{b.sigla}</small>
        </span>
      </div>
    </section>
  );
}

function Distribuicao({ chances, a, b, lado, resultado, t }) {
  const maior = Math.max(...RESULTADOS.flatMap((r) => [chances.placares.a[r], chances.placares.b[r]]));
  return (
    <section className="painel">
      <h2 className="titulo-secao">{t("como_termina")}</h2>
      <div className="distribuicao">
        {RESULTADOS.map((r) => (
          <div key={r} className="distribuicao-grupo">
            <div className="distribuicao-barras">
              {["a", "b"].map((l) => {
                const p = chances.placares[l][r];
                const aconteceu = l === lado && r === resultado;
                return (
                  <div key={l} className={`barra-coluna ${aconteceu ? "aconteceu" : ""}`}>
                    <span className="barra-valor">{porcento(p, p < 0.1 ? 1 : 0)}</span>
                    <span className={`barra lado-${l}`} style={{ height: `${(100 * p) / maior}%` }} />
                  </div>
                );
              })}
            </div>
            <span className="distribuicao-rotulo">{r}</span>
          </div>
        ))}
      </div>
      <p className="legenda">
        <span className="ponto lado-a" /> {t("vence", { time: <Nome>{a.sigla}</Nome> })} <span className="ponto lado-b" />{" "}
        {t("vence", { time: <Nome>{b.sigla}</Nome> })} <span className="legenda-aconteceu">{t("o_que_aconteceu")}</span>
      </p>
    </section>
  );
}
