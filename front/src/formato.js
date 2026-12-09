// Idioma usado nos números (27.3 x 27,3) e nos rótulos das eras; o App atualiza a cada troca de idioma.
let idiomaAtual = "en";
export const usarIdioma = (idioma) => {
  idiomaAtual = idioma;
};

const LOCAIS = { en: "en-US", pt: "pt-BR" };
export const numero = (valor, casas = 0) =>
  valor.toLocaleString(LOCAIS[idiomaAtual], { minimumFractionDigits: casas, maximumFractionDigits: casas });

export const porcento = (valor, casas = 0) => `${numero(100 * valor, casas)}%`;

export const comSinal = (valor, casas = 1) => `${valor > 0 ? "+" : ""}${numero(valor, casas)}`;

// "anos 90" -> "90": o valor de data-era que escolhe o tema.
export const temaDaEra = (era) => era.replace("anos ", "");

// Rótulo para exibir a era; o nome em português ("anos 90") segue sendo o identificador da API.
const ROTULOS_DAS_ERAS = {
  en: { "anos 70": "1970s", "anos 80": "1980s", "anos 90": "1990s", "anos 2000": "2000s", "anos 2010": "2010s", "anos 2020": "2020s" },
  pt: { "anos 70": "Anos 70", "anos 80": "Anos 80", "anos 90": "Anos 90", "anos 2000": "Anos 2000", "anos 2010": "Anos 2010", "anos 2020": "Anos 2020" },
};
export const ERAS = Object.keys(ROTULOS_DAS_ERAS.pt);
export const rotuloDaEra = (era) => ROTULOS_DAS_ERAS[idiomaAtual][era] ?? era;

export const campanha = (time) => `${time.vitorias}-${time.derrotas}`;
