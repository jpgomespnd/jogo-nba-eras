import { useIdioma, useTexto } from "../idioma.js";
import { NIVEIS, pontosDe, quadradoDe } from "./deepCut.js";

// No fim: cada pergunta com o que a pessoa acertou e, fechada, a lista de todas as respostas certas, do arremesso
// mais longo (Deep Cut) ao mais curto.
export default function RespostasDeepCut({ perguntas, respostas, nomes }) {
  const t = useTexto();
  const idioma = useIdioma();
  return (
    <ol className="dc-respostas">
      {perguntas.map((p, k) => {
        const r = respostas[k];
        const porNivel = [...NIVEIS.keys()].reverse().map((nivel) => [nivel, p.respostas.filter(([, n]) => n === nivel)]);
        return (
          <li key={p.chave} className="painel">
            <p className="dc-resposta-cabeca">
              <span aria-hidden="true">{quadradoDe(r)}</span>
              <strong>{idioma === "pt" ? p.pt : p.en}</strong>
              <span className="placar-numero">+{pontosDe(r)}</span>
            </p>
            <p className="dc-sua">
              {r.acerto !== null ? (
                <>
                  {t("deepcut_sua")} <strong translate="no">{nomes.get(r.acerto)}</strong> ·{" "}
                  {t(`deepcut_nivel_${NIVEIS[r.nivel].chave}`)}
                </>
              ) : (
                t("deepcut_tijolo")
              )}
            </p>
            <details>
              <summary>{t("deepcut_todas", { n: p.respostas.length })}</summary>
              {porNivel.map(([nivel, lista]) => (
                <div key={nivel} className="dc-grupo">
                  <h3>
                    <span aria-hidden="true">{NIVEIS[nivel].quadrado}</span> {t(`deepcut_nivel_${NIVEIS[nivel].chave}`)}{" "}
                    <span className="placar-numero">+{NIVEIS[nivel].pontos}</span>
                  </h3>
                  <p translate="no">
                    {lista.map(([id]) => (
                      <span key={id} className={id === r.acerto ? "dc-sua-marca" : ""}>
                        {nomes.get(id) ?? `#${id}`}
                      </span>
                    ))}
                  </p>
                </div>
              ))}
            </details>
          </li>
        );
      })}
    </ol>
  );
}
