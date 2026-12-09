import { useEffect, useState } from "react";
import { carregarFotos } from "../diarios/dados.js";
import { useTexto } from "../idioma.js";
import Camisa from "./Camisa.jsx";

// Foto livre do jogador (Wikimedia Commons). O crédito que a licença pede fica num "i" discreto no canto, que
// mostra autor e licença e leva à página original da foto. Sem foto, ou se ela não carregar,
// aparece o avatar de camisa. Recebe as mesmas props da Camisa, mais o id da NBA e o nome.
export default function FotoDoJogador({ id, nome, tamanho = 96, ...camisa }) {
  const t = useTexto();
  const [foto, setFoto] = useState(undefined);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregarFotos().then((todas) => ativo && setFoto(todas[id] ?? null));
    return () => {
      ativo = false;
    };
  }, [id]);

  if (!foto || falhou) {
    return <Camisa {...camisa} tamanho={tamanho} rotulo={t("camisa_de", { nome })} />;
  }
  return (
    <figure className="foto-jogador" style={{ "--tamanho-foto": `${tamanho}px` }}>
      <img src={foto.url} alt={t("foto_de", { nome })} loading="lazy" onError={() => setFalhou(true)} />
      <a
        className="foto-credito"
        href={foto.pagina}
        target="_blank"
        rel="noreferrer"
        title={t("foto_credito", { autor: foto.autor, licenca: foto.licenca })}
        aria-label={t("foto_credito", { autor: foto.autor, licenca: foto.licenca })}
      >
        i
      </a>
    </figure>
  );
}
