import { useEffect, useState } from "react";
import { carregarFotos, carregarFotosNba, carregarJogadores, fotoNba, idPeloNome } from "../diarios/dados.js";
import { useTexto } from "../idioma.js";
import Camisa from "./Camisa.jsx";

const iniciaisDe = (nome = "") =>
  nome
    .split(" ")
    .filter(Boolean)
    .map((parte) => parte[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

// Foto do jogador, nesta ordem: a oficial da NBA; se não houver (ou não carregar), a foto livre do Wikimedia
// Commons, com o crédito que a licença pede num "i" no canto; por último, o avatar de camisa com as iniciais.
// Recebe as props da Camisa, mais o id da NBA e o nome. Sem id (o simulador só tem o nome), o id sai do nome e da
// temporada.
export default function FotoDoJogador({ id, nome, tamanho = 96, ...camisa }) {
  const t = useTexto();
  const chave = `${id ?? ""}|${nome}|${camisa.temporada ?? ""}`;
  const [fontes, setFontes] = useState({ chave: null, lista: [] });
  const [falhas, setFalhas] = useState({ chave, n: 0 });

  useEffect(() => {
    let ativo = true;
    Promise.all([carregarFotosNba(), carregarFotos(), id ? null : carregarJogadores().catch(() => null)]).then(
      ([nba, livres, jogadores]) => {
        if (!ativo) return;
        const pid = Number(id ?? idPeloNome(jogadores, nome, camisa.temporada)) || null;
        const lista = [];
        if (pid && nba.has(pid)) lista.push({ url: fotoNba(pid) });
        if (pid && livres[pid]) lista.push({ url: livres[pid].url, credito: livres[pid] });
        setFontes({ chave, lista });
      },
    );
    return () => {
      ativo = false;
    };
  }, [chave, id, nome, camisa.temporada]);

  const tentativa = falhas.chave === chave ? falhas.n : 0;
  const fonte = fontes.chave === chave ? fontes.lista[tentativa] : undefined;
  if (!fonte) {
    return (
      <Camisa
        {...camisa}
        iniciais={camisa.iniciais ?? iniciaisDe(nome)}
        tamanho={tamanho}
        rotulo={t("camisa_de", { nome })}
      />
    );
  }
  const credito = fonte.credito && t("foto_credito", { autor: fonte.credito.autor, licenca: fonte.credito.licenca });
  return (
    <figure className={`foto-jogador ${fonte.credito ? "" : "foto-nba"}`} style={{ "--tamanho-foto": `${tamanho}px` }}>
      <img
        key={fonte.url}
        src={fonte.url}
        alt={t("foto_de", { nome })}
        loading="lazy"
        onError={() => setFalhas({ chave, n: tentativa + 1 })}
      />
      {credito && (
        <a className="foto-credito" href={fonte.credito.pagina} target="_blank" rel="noreferrer" title={credito} aria-label={credito}>
          i
        </a>
      )}
    </figure>
  );
}
