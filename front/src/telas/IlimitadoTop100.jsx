import { useEffect, useMemo, useState } from "react";
import BotaoConfirmar from "../componentes/BotaoConfirmar.jsx";
import { Aviso } from "../componentes/Moldura.jsx";
import BuscaJogador from "../diarios/BuscaJogador.jsx";
import { proximoDesafio, useDados, useGuardado } from "../diarios/ilimitado.js";
import MolduraIlimitado from "../diarios/MolduraIlimitado.jsx";
import { tituloDaLista } from "../diarios/tituloDaLista.jsx";
import { ERROS, pontuar, TAMANHOS } from "../diarios/top100.js";
import { numero } from "../formato.js";
import { useTexto } from "../idioma.js";
import { Grade, Placar } from "./Top100.jsx";

const LISTA_NOVA = { tamanho: null, certos: [], erros: [], terminou: false, recordeBatido: false };
const INICIAL = { ...LISTA_NOVA, atual: null, vistos: [], recordes: {} };

const chave = (l) => [l.tipo, l.fase, l.estatistica, l.decada, l.temporada].join(":");

// Top 100 sem fim: listas da liga de 2000-01 em diante, no tamanho que quem joga quiser, pulando à vontade.
export default function IlimitadoTop100() {
  const t = useTexto();
  const { dados, jogadores, erro, tentar } = useDados("top100");
  const [estado, guardar] = useGuardado("top100", INICIAL);
  const [ultimo, setUltimo] = useState(null);
  const porChave = useMemo(() => new Map((dados ?? []).map((l) => [chave(l), l])), [dados]);
  const nomes = useMemo(() => new Map((jogadores ?? []).map((j) => [j[0], j[1]])), [jogadores]);
  const sorteada = porChave.get(estado.atual);
  const { tamanho } = estado;
  const lista = useMemo(
    () => (sorteada && tamanho ? sorteada.lista.slice(0, tamanho).map(([id, v]) => [id, nomes.get(id), v]) : []),
    [sorteada, tamanho, nomes],
  );

  function sortearOutra() {
    const vistos = estado.atual ? [...estado.vistos, estado.atual] : estado.vistos;
    setUltimo(null);
    guardar({ ...estado, ...LISTA_NOVA, ...proximoDesafio([...porChave.keys()], vistos) });
  }

  const faltaSortear = dados !== null && !sorteada;
  useEffect(() => {
    if (faltaSortear) sortearOutra();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faltaSortear]);

  function terminar(novo) {
    const pontos = pontuar(lista, novo.certos);
    const recorde = novo.recordes[tamanho] ?? 0;
    return {
      ...novo,
      terminou: true,
      recordeBatido: pontos > recorde,
      recordes: { ...novo.recordes, [tamanho]: Math.max(recorde, pontos) },
    };
  }

  function palpitar(id) {
    if (estado.terminou) return;
    const posicao = lista.findIndex(([i]) => i === id) + 1;
    let novo = posicao ? { ...estado, certos: [...estado.certos, id] } : { ...estado, erros: [...estado.erros, id] };
    if (novo.erros.length >= ERROS || novo.certos.length === lista.length) novo = terminar(novo);
    setUltimo({ id, posicao });
    guardar(novo);
  }

  let corpo;
  if (!sorteada || !jogadores) {
    corpo = (
      <Aviso erro={erro} aoTentar={tentar}>
        <p>{t("ilimitado_carregando")}</p>
      </Aviso>
    );
  } else {
    const { titulo, sub } = tituloDaLista(sorteada, t);
    const pontos = pontuar(lista, estado.certos);
    corpo = (
      <>
        <section className="painel top100-desafio" aria-labelledby="titulo-lista">
          <h2 id="titulo-lista" className="top100-lista-titulo">
            {titulo}
          </h2>
          <p className="confronto-ajuda">{sub}</p>
          {tamanho ? (
            <Placar acertos={estado.certos.length} total={tamanho} erros={estado.erros.length} pontos={pontos} />
          ) : (
            <fieldset className="top100-tamanhos">
              <legend>{t("top100_escolha_tamanho")}</legend>
              <div>
                {TAMANHOS.map((n) => (
                  <button key={n} type="button" className="botao" onClick={() => guardar({ ...estado, tamanho: n })}>
                    Top {n}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {tamanho && !estado.terminou && (
            <>
              <BuscaJogador
                key={estado.atual}
                jogadores={jogadores}
                aoEscolher={palpitar}
                ignorar={[...estado.certos, ...estado.erros]}
              />
              <p className="top100-ultimo" role="status">
                {ultimo &&
                  t(ultimo.posicao ? "top100_achou" : "top100_nao_esta", {
                    nome: <strong translate="no">{nomes.get(ultimo.id)}</strong>,
                    n: ultimo.posicao,
                  })}
              </p>
            </>
          )}
          {estado.erros.length > 0 && (
            <p className="top100-errados">
              {t("top100_fora")} <span translate="no">{estado.erros.map((id) => nomes.get(id)).join(", ")}</span>
            </p>
          )}
          {!estado.terminou && (
            <div className="acoes">
              {tamanho ? (
                <BotaoConfirmar aoConfirmar={sortearOutra}>{t("ilimitado_pular")}</BotaoConfirmar>
              ) : (
                <button className="botao botao-discreto" onClick={sortearOutra}>
                  {t("ilimitado_pular")}
                </button>
              )}
              {tamanho && (
                <BotaoConfirmar aoConfirmar={() => guardar(terminar(estado))}>{t("top100_desistir")}</BotaoConfirmar>
              )}
            </div>
          )}
        </section>
        {estado.terminou && (
          <section className="painel diario-resultado acertou" aria-live="polite">
            <p className="diario-veredito">
              {t("top100_resultado", { n: estado.certos.length, pontos: numero(pontos) })}
            </p>
            <p>
              {estado.recordeBatido
                ? t("ilimitado_novo_recorde")
                : t("ilimitado_top_recorde", { n: tamanho, pontos: numero(estado.recordes[tamanho]) })}
            </p>
            <div className="acoes">
              <button className="botao botao-principal" onClick={sortearOutra}>
                {t("ilimitado_proximo")}
              </button>
            </div>
          </section>
        )}
        {tamanho && <Grade dia={sorteada} lista={lista} acertos={estado.certos} terminou={estado.terminou} />}
      </>
    );
  }
  return (
    <MolduraIlimitado
      jogo="top100"
      titulo={t("top100_titulo")}
      rodape={t("rodape_top100")}
      regras={[1, 2, 3].map((n) => t(`ilimitado_regra_top_${n}`, { n: ERROS }))}
      classe="diario-largo top100"
    >
      {corpo}
    </MolduraIlimitado>
  );
}
