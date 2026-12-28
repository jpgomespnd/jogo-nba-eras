// As chances como luzes de placar: uma vermelha acesa por erro, as outras apagadas (como no Quem fez essa linha?).
export default function LuzesDeErro({ erros, total, rotulo, className = "" }) {
  return (
    <span className={`luzes-erro ${className}`} role="img" aria-label={rotulo}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < erros ? "acesa" : ""} />
      ))}
    </span>
  );
}
