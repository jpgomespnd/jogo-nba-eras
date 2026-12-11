import { useEffect, useState } from "react";
import { Aviso, Rodape, Topo } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import BotaoIlimitado from "../diarios/BotaoIlimitado.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarIndiceDaQuadra, carregarQuadra } from "../diarios/dados.js";
import Numeros from "../diarios/Numeros.jsx";
import Quadra from "../diarios/Quadra.jsx";
import { avaliar } from "../diarios/quadra.js";
import Regras from "../diarios/Regras.jsx";
import { useTexto } from "../idioma.js";
import "../diarios/diarios.css";

const CHAVE_REGRAS_VISTAS = (jogo) => `jogo-nba-eras:diario:${jogo}:regras`;
const REGRAS = [1, 2, 3, 4, 5];

function jaViuAsRegras(jogo) {
  try {
    return localStorage.getItem(CHAVE_REGRAS_VISTAS(jogo)) === "1";
  } catch {
    return false;
  }
}

// "Which Way?" (jogo "caminho") e "Can You Nail It?" (jogo "cravar") do dia.
// O progresso de cada dia: { escolhas: [coluna por linha], terminou, acertou, nota }.
export default function JogoDaQuadra({ jogo }) {
  const t = useTexto();
  const hoje = useHoje();
  const [indice, setIndice] = useState(null);
  // { n, desafio }: o desafio vem com o número do dia, para o de ontem nunca aparecer como o de hoje.
  const [dia, setDia] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(jogo));
  const [regras, setRegras] = useState(() => !jaViuAsRegras(jogo));

  const n = indice ? numeroDoDia(indice.inicio, hoje) : null;

  useEffect(() => {
    carregarIndiceDaQuadra(jogo)
      .then(setIndice)
      .catch((e) => setErro(e.message));
  }, [jogo, tentativa]);

  useEffect(() => {
    if (n === null) return;
    let ativo = true;
    carregarQuadra(jogo, n)
      .then((desafio) => ativo && setDia({ n, desafio }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [jogo, n, tentativa]);

  const escolhas = progresso[n]?.escolhas ?? [];

  function guardarHoje(resultado) {
    const novo = { ...progresso, [n]: resultado };
    setProgresso(novo);
    salvarProgresso(jogo, novo);
  }

  function arremessar() {
    const { acertou, nota } = avaliar(jogo, dia.desafio, escolhas);
    guardarHoje({ escolhas, terminou: true, acertou, nota });
  }

  function fecharRegras() {
    try {
      localStorage.setItem(CHAVE_REGRAS_VISTAS(jogo), "1");
    } catch {
      // Sem armazenamento: as regras abrem de novo na próxima visita.
    }
    setRegras(false);
  }

  let corpo;
  if (n === null || dia?.n !== n) {
    corpo = (
      <Aviso
        erro={erro}
        aoTentar={() => {
          setErro(null);
          setTentativa((x) => x + 1);
        }}
      >
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (!dia.desafio) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    const { nota, acertou } = progresso[n] ?? {};
    const texto = `${t(`${jogo}_titulo`)} #${n} · ${nota}% ${nota === 100 ? "🎯" : acertou ? "🏀" : "🧱"}`;
    corpo = (
      <Quadra
        key={n}
        jogo={jogo}
        desafio={dia.desafio}
        escolhas={escolhas}
        fim={Boolean(progresso[n]?.terminou)}
        aoEscolher={(novas) => guardarHoje({ escolhas: novas, terminou: false })}
        aoArremessar={arremessar}
        resultado={
          <>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={jogo} texto={texto} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="quadra_cestas" />
            <Contagem />
          </>
        }
      />
    );
  }

  return (
    <div className="tela">
      <Topo />
      <main className="conteudo diario">
        <header className="diario-cabeca">
          <div>
            <p className="diario-kicker">{t("diario_numero", { n: Math.max(n ?? 1, 1) })}</p>
            <h1 className="chamada-titulo diario-titulo">{t(`${jogo}_titulo`)}</h1>
          </div>
          <div className="diario-cabeca-botoes">
            <BotaoIlimitado jogo={jogo} />
            <button className="botao botao-discreto" onClick={() => setRegras(true)}>
              {t("como_jogar")}
            </button>
          </div>
        </header>
        {corpo}
      </main>
      <Rodape>{t("rodape_quadra")}</Rodape>
      <Regras aberto={regras} aoFechar={fecharRegras} titulo={t("como_jogar")}>
        <ul className="regras-lista">
          {REGRAS.map((r) => (
            <li key={r}>{t(`${jogo}_regra_${r}`)}</li>
          ))}
        </ul>
      </Regras>
    </div>
  );
}
