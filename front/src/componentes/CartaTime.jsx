import { campanha, comSinal, numero } from "../formato.js";
import FotoDoJogador from "./FotoDoJogador.jsx";
import { useTexto } from "../idioma.js";

export default function CartaTime({ lado, rotulo, temporadas, temporada, times, time, aoTrocarTemporada, aoTrocarTime, desativado = false }) {
  const t = useTexto();
  return (
    <section className={`carta-time lado-${lado}`} aria-label={rotulo}>
      <div className="carta-controles">
        <label>
          {t("temporada")}
          <select value={temporada} onChange={(e) => aoTrocarTemporada(e.target.value)} disabled={desativado}>
            {temporadas.map((temp) => (
              <option key={temp}>{temp}</option>
            ))}
          </select>
        </label>
        <label>
          {t("time")}
          <select translate="no" value={time?.id ?? ""} onChange={(e) => aoTrocarTime(Number(e.target.value))} disabled={!times || desativado}>
            {(times ?? []).map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.campeao ? `${opcao.nome} 🏆` : opcao.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      {time ? (
        <>
          <div className="carta-cabeca">
            <div className="sigla" aria-hidden="true" translate="no">
              {time.sigla}
            </div>
            <div>
              <h2 className="carta-nome" translate="no">
                <span className="led aceso">{time.nome}</span>
              </h2>
              <p className="carta-campanha">
                {t("campanha", { campanha: <span className="placar-numero">{campanha(time)}</span>, temporada, saldo: comSinal(time.saldo) })}
              </p>
              {time.campeao && <p className="selo-campeao">{t("campeao", { temporada })}</p>}
            </div>
          </div>
          <ul className="selos" aria-label={t("estilo_de_jogo")}>
            {time.selos.length ? (
              time.selos.map((s) => <li key={s}>{s}</li>)
            ) : (
              <li className="selo-vazio">{t("sem_destaques")}</li>
            )}
          </ul>
          {time.estimado && <p className="aviso-estimado">{t("aviso_estimado")}</p>}
          <p className="rotulo">{t("cestinhas")}</p>
          <ol className="cestinhas">
            {time.destaques.map((d) => (
              <li key={d.jogador}>
                <span className="foto-e-nome">
                  <FotoDoJogador nome={d.jogador} tamanho={20} time={time.id} temporada={temporada} />
                  <span translate="no">{d.jogador}</span>
                </span>
                <span className="placar-numero">{numero(d.pontos_por_jogo, 1)}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <div className="carta-vazia">{t("carregando_times", { temporada })}</div>
      )}
    </section>
  );
}
