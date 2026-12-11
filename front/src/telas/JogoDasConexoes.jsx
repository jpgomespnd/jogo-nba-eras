import { useState } from "react";
import { Aviso } from "../componentes/Moldura.jsx";
import { estatisticas, lerProgresso, salvarProgresso } from "../diarios/base.js";
import BotaoCompartilharDiario from "../diarios/BotaoCompartilharDiario.jsx";
import { avaliar, JOGO_CONEXOES as JOGO, quadrados } from "../diarios/conexoes.js";
import Conexoes from "../diarios/Conexoes.jsx";
import Contagem from "../diarios/Contagem.jsx";
import MolduraDiario from "../diarios/MolduraDiario.jsx";
import Numeros from "../diarios/Numeros.jsx";
import { useDia } from "../diarios/useDia.js";
import { useTexto } from "../idioma.js";

// "What Connects Them?" do dia. O progresso de cada dia: { palpites: [[4 ids]], terminou, acertou, achados }.
export default function JogoDasConexoes() {
  const t = useTexto();
  const { n, desafio, erro, tentar } = useDia(JOGO);
  const [progresso, setProgresso] = useState(() => lerProgresso(JOGO));
  const palpites = progresso[n]?.palpites ?? [];

  function palpitar(novos) {
    const { terminou, acertou, achados } = avaliar(desafio.grupos, novos);
    const novo = { ...progresso, [n]: { palpites: novos, terminou, acertou, achados: achados.length } };
    setProgresso(novo);
    salvarProgresso(JOGO, novo);
  }

  let corpo;
  if (desafio === undefined) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("diario_carregando")}</p>
      </Aviso>
    );
  } else if (desafio === null) {
    corpo = (
      <div className="aviso">
        <p>{t("diario_acabou")}</p>
      </div>
    );
  } else {
    const texto = `${t("conexoes_titulo")} #${n}\n${quadrados(desafio.grupos, palpites).join("\n")}`;
    corpo = (
      <Conexoes
        key={n}
        grupos={desafio.grupos}
        jogadores={desafio.jogadores}
        palpites={palpites}
        aoPalpitar={palpitar}
        resultado={
          <>
            <div className="acoes">
              <BotaoCompartilharDiario jogo={JOGO} texto={texto} />
            </div>
            <Numeros numeros={estatisticas(progresso, n)} acertos="conexoes_vencidos" />
            <Contagem />
          </>
        }
      />
    );
  }
  return (
    <MolduraDiario jogo={JOGO} n={n} rodape={t("rodape_conexoes")}>
      {corpo}
    </MolduraDiario>
  );
}
