import { useContext, useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { useTexto } from "../idioma.js";
import { estatisticas, lerProgresso, numeroDoDia, quadradinhos, useHoje } from "../diarios/base.js";
import { JOGO_CONFRONTO } from "../diarios/confronto.js";
import BotaoIlimitado from "../diarios/BotaoIlimitado.jsx";
import Contagem from "../diarios/Contagem.jsx";
import {
  carregarAlvo,
  carregarIndice,
  carregarIndiceDaCarreira,
  carregarIndiceDoMaiorMenor,
  carregarIndiceDoConfronto,
  carregarIndiceDoTop100,
  carregarQuemFez,
} from "../diarios/dados.js";
import { JOGO_ALVO } from "../diarios/alvo.js";
import { JOGO_CONEXOES } from "../diarios/conexoes.js";
import { JOGOS_DA_QUADRA } from "../diarios/quadra.js";
import { JOGO_RANKING, TAMANHO } from "../diarios/ranking.js";
import { JOGO_TOP100 } from "../diarios/top100.js";
import { ContextoNavegar } from "../navegacao.js";
import { JOGO as QUEM_FEZ, PALPITES } from "./QuemFez.jsx";
import "../diarios/diarios.css";

function Cartao({ jogo, inicio, hoje, titulo, resumo, situacao }) {
  const t = useTexto();
  const irPara = useContext(ContextoNavegar);
  const n = numeroDoDia(inicio, hoje);
  const progresso = lerProgresso(jogo);
  const resultado = progresso[n];
  const { sequencia } = estatisticas(progresso, n);
  return (
    <li className="painel jogo-diario">
      <div>
        <p className="diario-kicker">{t("diario_numero", { n: Math.max(n, 1) })}</p>
        <h2 className="titulo-secao">{titulo}</h2>
        <p>{resumo}</p>
      </div>
      <p className="jogo-diario-situacao">
        {situacao(resultado)}
        {sequencia > 0 && <span className="jogo-diario-sequencia">{t("diario_sequencia_curta", { n: sequencia })}</span>}
      </p>
      <div className="jogo-diario-botoes">
        <button className="botao botao-principal" onClick={() => irPara(jogo)}>
          {resultado?.terminou && (jogo !== JOGO_CONFRONTO || resultado.resultado)
            ? t("diario_ver_resultado")
            : t("diario_jogar")}
        </button>
        {jogo !== JOGO_CONFRONTO && <BotaoIlimitado jogo={jogo} />}
      </div>
    </li>
  );
}

// Os jogos diários: um cartão por jogo, com o número de hoje, o resultado (se já jogou) e a sequência.
export default function Diarios() {
  const t = useTexto();
  const hoje = useHoje();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    Promise.all([
      carregarQuemFez(),
      carregarIndiceDoConfronto(),
      carregarIndiceDoTop100(),
      carregarIndiceDaCarreira(),
      carregarIndiceDoMaiorMenor(),
      ...JOGOS_DA_QUADRA.map(carregarIndice),
      carregarAlvo(),
      carregarIndice(JOGO_RANKING),
      carregarIndice(JOGO_CONEXOES),
    ])
      .then(([quemFez, confronto, top100, carreira, maiorMenor, caminho, cravar, alvo, ranking, conexoes]) =>
        setDados({ quemFez, confronto, top100, carreira, maiorMenor, caminho, cravar, alvo, ranking, conexoes }),
      )
      .catch((e) => setErro(e.message));
  }, [tentativa]);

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
            <ul className="jogos-diarios">
              <Cartao
                jogo={QUEM_FEZ}
                inicio={dados.quemFez.inicio}
                hoje={hoje}
                titulo={t("quem_fez_titulo")}
                resumo={t("quem_fez_resumo", { n: PALPITES })}
                situacao={(r) =>
                  r?.terminou ? (
                    <>
                      <span aria-hidden="true">{quadradinhos(r)}</span>{" "}
                      {r.acertou ? `${r.palpites.length}/${PALPITES}` : `X/${PALPITES}`}
                    </>
                  ) : r?.palpites.length ? (
                    t("diario_em_andamento", { n: r.palpites.length, total: PALPITES })
                  ) : (
                    t("diario_nao_jogou")
                  )
                }
              />
              <Cartao
                jogo={JOGO_CONFRONTO}
                inicio={dados.confronto.inicio}
                hoje={hoje}
                titulo={t("confronto_titulo")}
                resumo={t("confronto_resumo")}
                situacao={(r) =>
                  r?.resultado
                    ? `${r.pontos}/100`
                    : r?.comecou
                      ? t("confronto_em_andamento")
                      : t("diario_nao_jogou")
                }
              />
              <Cartao
                jogo={JOGO_TOP100}
                inicio={dados.top100.inicio}
                hoje={hoje}
                titulo={t("top100_titulo")}
                resumo={t("top100_resumo")}
                situacao={(r) =>
                  r?.terminou
                    ? `${r.acertos.length}/${r.tamanho ?? 100} · ${r.pontos} ${t("top100_pts")}`
                    : r?.acertos.length || r?.erros.length
                      ? t("top100_em_andamento", { n: r.acertos.length })
                      : t("diario_nao_jogou")
                }
              />
              <Cartao
                jogo="carreira"
                inicio={dados.carreira.inicio}
                hoje={hoje}
                titulo={t("carreira_titulo")}
                resumo={t("carreira_resumo")}
                situacao={(r) =>
                  r?.terminou ? (
                    <>
                      <span aria-hidden="true">{quadradinhos(r)}</span>{" "}
                      {r.acertou ? `${r.palpites.length}/6` : "X/6"}
                    </>
                  ) : r?.palpites.length ? (
                    t("diario_em_andamento", { n: r.palpites.length, total: 6 })
                  ) : (
                    t("diario_nao_jogou")
                  )
                }
              />
              <Cartao
                jogo="maior-menor"
                inicio={dados.maiorMenor.inicio}
                hoje={hoje}
                titulo={t("mm_titulo")}
                resumo={t("mm_resumo")}
                situacao={(r) =>
                  r?.terminou ? (
                    <>
                      <span aria-hidden="true">{r.respostas.map((ok) => (ok ? "🟩" : "🟥")).join("")}</span>{" "}
                      {r.respostas.filter(Boolean).length}/10
                    </>
                  ) : r?.respostas.length ? (
                    t("diario_em_andamento", { n: r.respostas.length, total: 10 })
                  ) : (
                    t("diario_nao_jogou")
                  )
                }
              />
              {[...JOGOS_DA_QUADRA, JOGO_ALVO].map((jogo) => (
                <Cartao
                  key={jogo}
                  jogo={jogo}
                  inicio={dados[jogo].inicio}
                  hoje={hoje}
                  titulo={t(`${jogo}_titulo`)}
                  resumo={t(`${jogo}_resumo`)}
                  situacao={(r) =>
                    r?.terminou
                      ? `${r.nota}%`
                      : r?.escolhas.length
                        ? t("quadra_em_andamento", { n: r.escolhas.length })
                        : t("diario_nao_jogou")
                  }
                />
              ))}
              <Cartao
                jogo={JOGO_RANKING}
                inicio={dados.ranking.inicio}
                hoje={hoje}
                titulo={t("ranking_titulo")}
                resumo={t("ranking_resumo")}
                situacao={(r) =>
                  r?.terminou
                    ? `${r.pontos}/${TAMANHO}`
                    : r?.lugares.length
                      ? t("ranking_em_andamento", { n: r.lugares.length })
                      : t("diario_nao_jogou")
                }
              />
              <Cartao
                jogo={JOGO_CONEXOES}
                inicio={dados.conexoes.inicio}
                hoje={hoje}
                titulo={t("conexoes_titulo")}
                resumo={t("conexoes_resumo")}
                situacao={(r) =>
                  r?.terminou
                    ? t("conexoes_situacao", { n: r.achados })
                    : r?.palpites.length
                      ? t("conexoes_em_andamento", { n: r.achados })
                      : t("diario_nao_jogou")
                }
              />
            </ul>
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
