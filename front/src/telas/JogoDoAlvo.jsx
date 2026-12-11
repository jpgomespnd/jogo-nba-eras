import { useEffect, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { avaliar, JOGO_ALVO as JOGO } from "../diarios/alvo.js";
import Alvo from "../diarios/Alvo.jsx";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarAlvo, carregarJogadores, carregarTotais } from "../diarios/dados.js";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import { useTexto } from "../idioma.js";

// "How Close?" do dia. O progresso de cada dia: { escolhas: [ids], terminou, acertou, nota }.
export default function JogoDoAlvo() {
  const t = useTexto();
  const hoje = useHoje();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));

  useEffect(() => {
    let ativo = true;
    Promise.all([carregarAlvo(), carregarTotais(), carregarJogadores()])
      .then(([desafios, totais, jogadores]) => ativo && setDados({ desafios, totais, jogadores }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const n = dados ? numeroDoDia(dados.desafios.inicio, hoje) : null;
  const desafio = dados?.desafios.dias[n - 1];
  const { escolhas = [], terminou = false, acertou, nota } = progresso[n] ?? {};

  function guardarHoje(resultado) {
    const novo = { ...progresso, [n]: resultado };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  function confirmar() {
    const fim = avaliar(dados.totais, desafio, escolhas);
    guardarHoje({ escolhas, terminou: true, acertou: fim.acertou, nota: fim.nota });
  }

  let corpo;
  if (!dados) {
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
  } else if (!desafio) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    const texto = `${t("alvo_titulo")} #${n} · ${nota}% ${nota === 100 ? "🎯" : acertou ? "🏀" : "🧱"}`;
    corpo = (
      <Alvo
        key={n}
        desafio={desafio}
        totais={dados.totais}
        jogadores={dados.jogadores}
        escolhas={escolhas}
        fim={terminou}
        aoEscolher={(novas) => guardarHoje({ escolhas: novas, terminou: false })}
        aoConfirmar={confirmar}
        resultado={
          <>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="quadra_cestas" />
            <Contagem />
          </>
        }
      />
    );
  }
  return (
    <MolduraDiario jogo={JOGO} n={n} rodape={t("rodape_alvo")}>
      {corpo}
    </MolduraDiario>
  );
}
