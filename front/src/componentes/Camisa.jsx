import { contraste, coresDoTime } from "../cores.js";

// Avatar de camisa: uma regata com as cores aproximadas do time naquela época e o número (ou as iniciais) no peito.
// Feito por nós em SVG: aparece quando o jogador não tem foto da NBA nem foto livre.
const NEUTRA = { principal: "#5b6475", secundaria: "#c9ced8" };

const corDoTexto = (fundo) => (contraste(fundo, "#0b0b0b") >= contraste(fundo, "#ffffff") ? "#0b0b0b" : "#ffffff");

export default function Camisa({ time, temporada, numero, iniciais, rotulo, tamanho = 72 }) {
  const cores = (time && coresDoTime(time, temporada ?? 2000)) || NEUTRA;
  const texto = numero ?? iniciais ?? "";
  const fonte = texto.length >= 3 ? 26 : 34;
  return (
    <svg
      className="camisa"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : "true"}
    >
      <path
        d="M30 8 C34 20 66 20 70 8 L84 14 C80 26 80 36 86 44 L86 94 L14 94 L14 44 C20 36 20 26 16 14 Z"
        fill={cores.principal}
        stroke={cores.secundaria}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M30 8 C34 20 66 20 70 8" fill="none" stroke={cores.secundaria} strokeWidth="6" />
      <text
        x="50"
        y="66"
        textAnchor="middle"
        fontSize={fonte}
        fontWeight="800"
        fontFamily="var(--fonte-titulo, sans-serif)"
        fill={corDoTexto(cores.principal)}
        stroke={cores.secundaria}
        strokeWidth="1.2"
        paintOrder="stroke"
      >
        {texto}
      </text>
    </svg>
  );
}
