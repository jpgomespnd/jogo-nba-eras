import { useTexto } from "../idioma.js";

export function Trofeu({ className = "" }) {
  return (
    <svg className={`trofeu ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M7 2h10v2h3.5v3.2A4.3 4.3 0 0 1 16.4 11.5 5.2 5.2 0 0 1 13 14.6V17h3.2v1.6H18V22H6v-3.4h1.8V17H11v-2.4a5.2 5.2 0 0 1-3.4-3.1A4.3 4.3 0 0 1 3.5 7.2V4H7V2zm-1.6 3.8v1.4a2.4 2.4 0 0 0 1.7 2.3A5 5 0 0 1 7 8.6V5.8H5.4zm11.6 0v2.8c0 .3 0 .6-.1.9a2.4 2.4 0 0 0 1.7-2.3V5.8H17z"
      />
    </svg>
  );
}

// "2009-10" vira "09-10".
const temporadaCurta = (temporada) => temporada.slice(2);

// O estandarte de campeão, como os que ficam pendurados no teto do ginásio: ouro, troféu e a temporada.
export function Estandarte({ temporada }) {
  const t = useTexto();
  return (
    <div className="estandarte" role="img" aria-label={t("campeao", { temporada })}>
      <div className="estandarte-pano">
        <Trofeu />
        <b>{t("campeao_curto")}</b>
        <small>{temporada}</small>
      </div>
    </div>
  );
}

// No placar de LED do jogo: troféu e "Campeão 09-10" em ouro, debaixo da sigla.
export function CampeaoNoPlacar({ temporada }) {
  const t = useTexto();
  return (
    <span className="campeao-no-placar">
      <Trofeu />
      {t("campeao_curto")} {temporadaCurta(temporada)}
    </span>
  );
}
