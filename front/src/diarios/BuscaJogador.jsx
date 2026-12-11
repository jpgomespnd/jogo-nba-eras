import { useId, useMemo, useState } from "react";
import { useTexto } from "../idioma.js";
import { normalizar } from "./base.js";

const MAXIMO_DE_SUGESTOES = 8;

// "1990-91" e "2003-04" -> "1990–2004": os anos em que o jogador aparece no banco.
const anos = (primeira, ultima) => `${primeira.slice(0, 4)}–${Number(ultima.slice(0, 4)) + 1}`;

// Campo de busca com sugestões (combobox acessível): digita, escolhe com o mouse, o toque ou as setas + Enter.
// jogadores: [[id, nome, primeira, ultima], ...]; aoEscolher recebe o id; ignorar: ids que não aparecem mais.
export default function BuscaJogador({ jogadores, aoEscolher, ignorar = [], desativado = false }) {
  const t = useTexto();
  const [texto, setTexto] = useState("");
  const [ativo, setAtivo] = useState(0);
  const id = useId();

  const indice = useMemo(() => jogadores.map((j) => [normalizar(j[1]), j]), [jogadores]);
  const busca = normalizar(texto).trim();
  const sugestoes = useMemo(() => {
    if (busca.length < 2) return [];
    const fora = new Set(ignorar);
    const palavras = busca.split(/\s+/);
    const achados = indice.filter(([nome, j]) => !fora.has(j[0]) && palavras.every((p) => nome.includes(p)));
    // Primeiro quem tem um nome igual ao digitado ("wilkins" -> Dominique Wilkins antes de Dale Wilkinson),
    // depois quem tem um nome que começa assim, depois o resto; empates em ordem alfabética.
    const ultima = palavras.at(-1);
    const nota = (nome) => {
      const partes = nome.split(" ");
      // Todas as palavras inteiras no nome: "ray allen" mostra Ray Allen antes de Grayson Allen.
      if (palavras.every((p) => partes.includes(p))) return -1;
      if (partes.includes(ultima)) return 0;
      return partes.some((p) => p.startsWith(ultima)) ? 1 : 2;
    };
    achados.sort(([a], [b]) => nota(a) - nota(b) || a.localeCompare(b));
    return achados.slice(0, MAXIMO_DE_SUGESTOES).map(([, j]) => j);
  }, [busca, indice, ignorar]);

  function escolher(jogador) {
    aoEscolher(jogador[0]);
    setTexto("");
    setAtivo(0);
  }

  function aoTeclar(e) {
    if (!sugestoes.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const passo = e.key === "ArrowDown" ? 1 : -1;
      setAtivo((a) => (a + passo + sugestoes.length) % sugestoes.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      escolher(sugestoes[Math.min(ativo, sugestoes.length - 1)]);
    } else if (e.key === "Escape") {
      setTexto("");
    }
  }

  const aberta = sugestoes.length > 0;
  return (
    <div className="busca-jogador">
      <label className="visualmente-oculto" htmlFor={`${id}-campo`}>
        {t("diario_buscar_rotulo")}
      </label>
      <input
        id={`${id}-campo`}
        type="text"
        role="combobox"
        aria-expanded={aberta}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={aberta ? `${id}-${Math.min(ativo, sugestoes.length - 1)}` : undefined}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        placeholder={t("diario_buscar_dica")}
        value={texto}
        disabled={desativado}
        onChange={(e) => {
          setTexto(e.target.value);
          setAtivo(0);
        }}
        onKeyDown={aoTeclar}
      />
      <ul id={`${id}-lista`} role="listbox" className="busca-sugestoes" hidden={!aberta}>
        {sugestoes.map((j, i) => (
          <li
            key={j[0]}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === Math.min(ativo, sugestoes.length - 1)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => escolher(j)}
            onMouseEnter={() => setAtivo(i)}
          >
            <span translate="no">{j[1]}</span>
            <small>{anos(j[2], j[3])}</small>
          </li>
        ))}
      </ul>
      {busca.length >= 2 && !aberta && <p className="busca-vazia">{t("diario_buscar_nada")}</p>}
    </div>
  );
}
