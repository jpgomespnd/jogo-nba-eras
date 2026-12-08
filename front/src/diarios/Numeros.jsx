import { useTexto } from "../idioma.js";

// Sequência, melhor sequência, jogados e acertos (de estatisticas em base.js). acertos: chave do rótulo do último.
export default function Numeros({ numeros, acertos = "diario_acertos" }) {
  const t = useTexto();
  return (
    <dl className="diario-numeros">
      {[
        ["diario_sequencia", numeros.sequencia],
        ["diario_melhor_sequencia", numeros.melhor],
        ["diario_jogados", numeros.jogados],
        [acertos, numeros.acertos],
      ].map(([chave, n]) => (
        <div key={chave}>
          <dt>{t(chave)}</dt>
          <dd className="placar-numero">{n}</dd>
        </div>
      ))}
    </dl>
  );
}
