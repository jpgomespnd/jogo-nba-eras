import { useTexto } from "../idioma.js";
import { CampeaoNoPlacar } from "./Campeao.jsx";
import { SeloCesta } from "./Comemoracoes.jsx";
import FotoDoJogador from "./FotoDoJogador.jsx";
import { Nome, Texto } from "./Nome.jsx";

const ESTATISTICAS = [
  ["PTS", "pontos"],
  ["REB", "rebotes"],
  ["AST", "assistencias"],
];

function localDoJogo(jogo, serie, t) {
  if (serie.mando === "neutro") return t("quadra_neutra");
  return t("quadra_de", { time: <Nome>{jogo.a_em_casa ? serie.time_a.sigla : serie.time_b.sigla}</Nome> });
}

// narrado: o final deste jogo foi acompanhado lance a lance (aí a cesta decisiva já teve a sua comemoração).
export default function CartaoJogo({ jogo, serie, narrado, aoAbrirBox }) {
  const t = useTexto();
  const { time_a: a, time_b: b } = serie;
  const venceuA = jogo.pts_a > jogo.pts_b;
  const prorrogacao = jogo.prorrogacoes
    ? jogo.prorrogacoes === 1
      ? t("prorrogacao")
      : t("prorrogacoes", { n: jogo.prorrogacoes })
    : null;

  return (
    <article className="cartao-jogo" aria-label={t("jogo_n", { n: jogo.numero })}>
      <div className="cartao-topo">
        <span>
          {t("jogo_n", { n: jogo.numero })} · {localDoJogo(jogo, serie, t)}
        </span>
        <span className="cartao-selos">
          {jogo.cesta_da_vitoria && (
            <SeloCesta cesta={jogo.cesta_da_vitoria} lado={venceuA ? "a" : "b"} brilhar={!narrado} />
          )}
          {jogo.decisivo && <span className="selo-decisivo">{t("jogo_decisivo")}</span>}
        </span>
      </div>

      <div className={`placar ${a.campeao || b.campeao ? "com-campeao" : ""}`}>
        <div className={`placar-lado lado-a ${venceuA ? "vencedor" : ""}`}>
          <span className={`placar-sigla led ${venceuA ? "aceso" : ""}`} translate="no">
            {a.sigla}
            {a.campeao && <CampeaoNoPlacar temporada={a.temporada} />}
          </span>
          <span className="placar-numero placar-grande">{jogo.pts_a}</span>
        </div>
        <span className="placar-final">{prorrogacao ? `${t("final")}/${prorrogacao}` : t("final")}</span>
        <div className={`placar-lado lado-b ${venceuA ? "" : "vencedor"}`}>
          <span className="placar-numero placar-grande">{jogo.pts_b}</span>
          <span className={`placar-sigla led ${venceuA ? "" : "aceso"}`} translate="no">
            {b.sigla}
            {b.campeao && <CampeaoNoPlacar temporada={b.temporada} />}
          </span>
        </div>
      </div>

      <h2 className="manchete">
        <Texto>{jogo.manchete}</Texto>
      </h2>

      <table className="lideres">
        <caption className="rotulo">{t("lideres_do_jogo")}</caption>
        <tbody>
          {ESTATISTICAS.map(([chave, nome]) => {
            const [la, lb] = jogo.lideres.map((l) => l[chave]);
            return (
              <tr key={chave}>
                <td className="lider-a">
                  <span className="lider-com-foto">
                    <Nome>{la.jogador}</Nome> <b className="placar-numero">{la.valor}</b>
                    <FotoDoJogador nome={la.jogador} tamanho={26} time={a.id} temporada={a.temporada} />
                  </span>
                </td>
                <th scope="row" title={t(nome)}>
                  {chave}
                </th>
                <td className="lider-b">
                  <span className="lider-com-foto">
                    <FotoDoJogador nome={lb.jogador} tamanho={26} time={b.id} temporada={b.temporada} />
                    <b className="placar-numero">{lb.valor}</b> <Nome>{lb.jogador}</Nome>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {jogo.destaques.length > 0 && (
        <ul className="destaques" aria-label={t("destaques")}>
          {jogo.destaques.map((d) => (
            <li key={d.texto}>
              <span aria-hidden="true">★</span> <Texto>{d.texto}</Texto>
            </li>
          ))}
        </ul>
      )}

      <button className="botao abrir-box" onClick={aoAbrirBox}>
        {t("box_completo")}
      </button>
    </article>
  );
}
