// Link de uma série: temporadas, times, era, mando e semente na URL. Quem abre o link vê a mesma série,
// porque a API devolve sempre a mesma série para o mesmo pedido (a semente fixa o sorteio).

const ERAS = ["anos 70", "anos 80", "anos 90", "anos 2000", "anos 2010", "anos 2020"];
const MANDOS = ["a", "b", "neutro"];

// "2009-10" e o id do time viram "2009-10.1610612747"; a era "anos 90" vira "90".
export function linkDaSerie(confronto, semente) {
  return `${location.origin}${location.pathname}?${buscaDaSerie(confronto, semente)}`;
}

export function buscaDaSerie(confronto, semente) {
  return new URLSearchParams({
    a: `${confronto.temporada_a}.${confronto.time_a}`,
    b: `${confronto.temporada_b}.${confronto.time_b}`,
    era: confronto.era.replace("anos ", ""),
    mando: confronto.mando,
    s: String(semente),
  });
}

function lerTime(valor) {
  const partes = /^(\d{4}-\d{2})\.(\d+)$/.exec(valor ?? "");
  return partes && { temporada: partes[1], id: Number(partes[2]) };
}

// Lê a série do endereço atual; devolve null se faltar algo ou se algum valor não fizer sentido.
export function serieDoLink() {
  const busca = new URLSearchParams(location.search);
  const a = lerTime(busca.get("a"));
  const b = lerTime(busca.get("b"));
  const era = `anos ${busca.get("era")}`;
  const mando = busca.get("mando");
  const semente = Number(busca.get("s"));
  if (!a || !b || !ERAS.includes(era) || !MANDOS.includes(mando)) return null;
  if (!Number.isInteger(semente) || semente < 0 || semente > 2 ** 31 - 1) return null;
  return { escolha: { a, b, era, mando }, semente };
}

// Mantém no endereço a tela aberta, para que recarregar a página volte a ela e o "voltar" do navegador volte à tela
// anterior do site: ?diario=... nos jogos diários, ?pagina=... nas páginas legais, a série no simulador e nada na
// tela de escolha. substituir troca a entrada atual do histórico em vez de criar uma nova (ao abrir o site).
export function guardarTelaNoLink(busca, substituir = false) {
  const destino = busca ? `${location.pathname}?${busca}` : location.pathname;
  if (`${location.pathname}${location.search}` === destino) return;
  if (substituir) history.replaceState(null, "", destino);
  else history.pushState(null, "", destino);
}

// Copia o texto; o plano B (textarea + execCommand) cobre páginas sem HTTPS, como o site aberto pelo IP no celular.
async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.position = "fixed";
    campo.style.opacity = "0";
    document.body.append(campo);
    campo.select();
    const deu = document.execCommand("copy");
    campo.remove();
    return deu;
  }
}

// No celular abre a folha de compartilhar do sistema; no computador (ou sem navigator.share) copia o texto.
// Devolve "compartilhado", "copiado", "cancelado" ou "falhou".
export async function compartilhar({ texto, link }) {
  const celular = matchMedia("(pointer: coarse)").matches;
  if (celular && navigator.share) {
    try {
      await navigator.share({ title: "What If Hoops", text: texto, url: link });
      return "compartilhado";
    } catch (e) {
      if (e.name === "AbortError") return "cancelado";
      // Outro erro (permissão, formato): cai para a cópia.
    }
  }
  return (await copiar(`${texto} ${link}`)) ? "copiado" : "falhou";
}
