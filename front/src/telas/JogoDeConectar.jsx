import { useEffect, useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, numeroDoDia, salvarProgresso, useHoje } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import { iconeDe, JOGO_CONECTAR as JOGO, situacao } from "../diarios/conectar.js";
import Conectar from "../diarios/Conectar.jsx";
import Contagem from "../diarios/Contagem.jsx";
import { carregarCompanheiros, carregarConectar, carregarJogadores } from "../diarios/dados.js";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import { useTexto } from "../idioma.js";

// "Can You Connect Them?" do dia. O progresso de cada dia: { corrente: [ids], errados: [[a, b]], terminou, acertou, aMais }.
export default function JogoDeConectar() {
  const t = useTexto();
  const hoje = useHoje();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));

  useEffect(() => {
    let ativo = true;
    Promise.all([carregarConectar(), carregarCompanheiros(), carregarJogadores()])
      .then(([desafios, companheiros, jogadores]) => ativo && setDados({ desafios, companheiros, jogadores }))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const n = dados ? numeroDoDia(dados.desafios.inicio, hoje) : null;
  const desafio = dados?.desafios.dias[n - 1];
  const { corrente = [], errados = [], acertou, aMais } = progresso[n] ?? {};

  function mudar(novo) {
    const agora = situacao(dados.companheiros, desafio, novo.corrente, novo.errados);
    const salvo = {
      ...progresso,
      [n]: { ...novo, terminou: agora.terminou, acertou: agora.acertou, aMais: agora.aMais },
    };
    setProgresso(salvo);
    salvarProgresso(JOGO, salvo);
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
    const nome = (id) => dados.jogadores.find((j) => j[0] === id)[1];
    const placar = acertou
      ? `${nome(desafio.de)} ${"➡️👤".repeat(corrente.length)}➡️ ${nome(desafio.para)} ${iconeDe(aMais)}`
      : `${nome(desafio.de)} ➡️❌ ${nome(desafio.para)}`;
    corpo = (
      <Conectar
        key={n}
        desafio={desafio}
        companheiros={dados.companheiros}
        jogadores={dados.jogadores}
        corrente={corrente}
        errados={errados}
        aoMudar={mudar}
        resultado={
          <>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={`${t("conectar_titulo")} #${n}\n${placar}`} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="conexoes_vencidos" />
            <Contagem />
          </>
        }
      />
    );
  }
  return (
    <MolduraDiario jogo={JOGO} n={n} rodape={t("rodape_conectar")}>
      {corpo}
    </MolduraDiario>
  );
}
