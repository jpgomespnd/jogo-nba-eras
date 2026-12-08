import { useContext, useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, quadradinhos, useHoje } from "../diarios/base.js";
import Contagem from "../diarios/Contagem.jsx";
import { carregarQuemFez } from "../diarios/dados.js";
import { ContextoNavegar } from "../navegacao.js";
import { JOGO as QUEM_FEZ, PALPITES } from "./QuemFez.jsx";
import "../diarios/diarios.css";

// Os jogos diários: um cartão por jogo, com o número de hoje, o resultado (se já jogou) e a sequência.
export default function Diarios() {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  const hoje = useHoje();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    carregarQuemFez()
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [tentativa]);

  let cartao = null;
  if (dados) {
    const n = numeroDoDia(dados.inicio, hoje);
    const progresso = lerProgresso(QUEM_FEZ);
    const resultado = progresso[n];
    const { sequencia } = estatisticas(progresso, n);
    cartao = (
      <li className="painel jogo-diario">
        <div>
          <p className="diario-kicker">{t("diario_numero", { n: Math.max(n, 1) })}</p>
          <h2 className="titulo-secao">{t("quem_fez_titulo")}</h2>
          <p>{t("quem_fez_resumo", { n: PALPITES })}</p>
        </div>
        <p className="jogo-diario-situacao">
          {resultado?.terminou ? (
            <>
              <span aria-hidden="true">{quadradinhos(resultado)}</span>{" "}
              {resultado.acertou ? `${resultado.palpites.length}/${PALPITES}` : `X/${PALPITES}`}
            </>
          ) : resultado?.palpites.length ? (
            t("diario_em_andamento", { n: resultado.palpites.length, total: PALPITES })
          ) : (
            t("diario_nao_jogou")
          )}
          {sequencia > 0 && <span className="jogo-diario-sequencia">{t("diario_sequencia_curta", { n: sequencia })}</span>}
        </p>
        <button className="botao botao-principal" onClick={() => irPara(QUEM_FEZ)}>
          {resultado?.terminou ? t("diario_ver_resultado") : t("diario_jogar")}
        </button>
      </li>
    );
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario">
        <header>
          <h1 className="chamada-titulo diario-titulo">{t("diarios_titulo")}</h1>
          <p className="diario-subtitulo">{t("diarios_subtitulo")}</p>
        </header>
        {dados ? (
          <>
            <ul className="jogos-diarios">{cartao}</ul>
            <Contagem />
          </>
        ) : (
          <Aviso erro={erro} aoTentar={() => setTentativa((n) => n + 1)}>
            <p>{t("diario_carregando")}</p>
          </Aviso>
        )}
      </main>
      <Rodape>{t("rodape_diario")}</Rodape>
    </div>
  );
}
