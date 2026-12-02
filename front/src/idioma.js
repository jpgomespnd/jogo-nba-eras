import { Fragment, createContext, createElement, useContext } from "react";

// Idioma do site: inglês (padrão para quem não fala português) ou português. Nomes de times e jogadores não mudam.
export const IDIOMAS = [
  ["en", "EN"],
  ["pt", "PT"],
];

const CHAVE = "jogo-nba-eras:idioma";

export function idiomaSalvo() {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (IDIOMAS.some(([i]) => i === salvo)) return salvo;
  } catch {
    // Sem armazenamento: cai no idioma do navegador.
  }
  return navigator.language?.toLowerCase().startsWith("pt") ? "pt" : "en";
}

export function salvarIdioma(idioma) {
  try {
    localStorage.setItem(CHAVE, idioma);
  } catch {
    // Sem armazenamento (aba anônima, por exemplo): a escolha vale só nesta visita.
  }
}

export const ContextoIdioma = createContext({ idioma: "en", setIdioma: () => {} });

const TEXTOS = {
  en: {
    // Moldura
    aparencia: "Appearance",
    idioma: "Language",
    visual_claro: "Light",
    visual_escuro: "Dark",
    visual_era: "Era style",
    voltar_ao_inicio: "What If Hoops, back to the start",
    ao_vivo: "LIVE",
    slogan: "Any team. Any era. Best of 7.",
    nao_oficial: "is an unofficial project, not affiliated with the NBA.",
    acordando: "Waking up the simulator. After a quiet spell this can take up to a minute.",
    api_local: "The API didn't respond ({erro}). Make sure it is running with {comando} and try again.",
    sem_resposta: "Couldn't reach the simulator ({erro}). Give it a moment and try again.",
    tentar_de_novo: "Try again",
    muitos_pedidos: "too many requests, wait a minute",
    // Escolha
    carregando_temporadas: "Loading seasons and eras…",
    time_a: "Team A",
    time_b: "Team B",
    quadra_neutra: "Neutral court",
    subtitulo_escolha: "Best-of-7 series across eras",
    chamada: "The series that never happened.",
    escolha_a_era: "Pick the era the series is played in",
    posses_por_jogo: "{n} possessions per game",
    arremessos_de_3: "{n} of shots are 3s",
    melhor_de_7: "Best of 7",
    mando: "Home court",
    times_aleatorios: "Random teams",
    comecar_serie: "Start the series",
    rodape_escolha: "Each team's odds are revealed only when the series ends.",
    // Carta do time
    temporada: "Season",
    time: "Team",
    campanha: "{campanha} in {temporada}, {saldo} point differential",
    campeao: "{temporada} Champions",
    estilo_de_jogo: "Playing style",
    sem_destaques: "No standout traits",
    cestinhas: "Top scorers, points per game",
    carregando_times: "Loading {temporada} teams…",
    // Série
    montando_serie: "Setting up the series in the {era}…",
    serie_empatada: "Series tied {a}-{b}",
    vence_serie: "{lider} wins the series 4-{b}",
    lidera: "{lider} leads {a}-{b}",
    ate_sete_jogos: "Up to seven games, played under {era} conditions. The series starts when you say so.",
    trocar_times: "Change teams",
    controles: "Series controls",
    revelar: "Reveal the odds",
    proximo_jogo: "Next game",
    parar_automatico: "Stop autoplay",
    automatico: "Autoplay",
    pular_para_o_fim: "Skip to the end",
    jogar_de_novo: "Play again",
    outro_confronto: "New matchup",
    // Compartilhar
    compartilhar_resultado: "Share result",
    copiado: "Copied!",
    copiado_aviso: "Result and link copied to the clipboard",
    nao_copiou: "Couldn't copy",
    time_da_temporada: "{temporada} {nome}",
    compartilhar_resultado_texto: "🏀 The {vencedor} beat the {perdedor} {placar} in a series played by {era} rules.",
    compartilhar_mvp_texto: "Series MVP: {mvp}, {pts} PPG.",
    compartilhar_chamada: "Any team, any era. Watch it game by game:",
    rodape_serie: "One possible series; playing again gives a different one.",
    // Cartão do jogo e mini-cartões
    jogo_n: "Game {n}",
    quadra_de: "At {time}",
    jogo_decisivo: "Elimination game",
    game_winner: "Game winner",
    game_winner_quem: "{jogador} with {tempo} left",
    game_winner_estouro: "{jogador} at the buzzer",
    final: "Final",
    lideres_do_jogo: "Game leaders",
    pontos: "points",
    rebotes: "rebounds",
    assistencias: "assists",
    destaques: "Standout performances",
    box_completo: "Full box score",
    jogos_da_serie: "Series games",
    final_ao_vivo: "Live finish",
    nao_precisou: "Not needed",
    se_preciso: "If necessary",
    eliminacao: " · elimination",
    // Final narrado
    final_apertado: "Game {n} is coming down to the wire",
    falta_no_periodo: "{tempo} left in {periodo}. How do you want to see the finish?",
    acompanhar: "Watch play by play",
    simular_ate_o_fim: "Simulate to the end",
    final_do_jogo: "Finish of game {n}",
    jogo_ao_vivo: "Game {n} · live finish",
    velocidade: "Speed",
    pular_fim_do_jogo: "Skip to the end of the game",
    quarto: "Q{n}",
    prorrogacao: "OT",
    prorrogacoes: "{n}OT",
    // Box score
    jogador: "Player",
    fechar: "Close",
    eliminado: "Fouled out",
    titulo_box: "Game {n}: {placar}",
    // Revelação
    serie_encerrada: "Series over · {era}",
    resultado_da_serie: "Series result",
    venceu_sobre: "{vencedor} over {perdedor}",
    jogos_na_era: "{n} games under {era} conditions.",
    uma_serie: "One simulated series",
    mvp: "Series MVP",
    por_jogo: "per game",
    simulando: "Simulating 10,000 series to find out who was favored…",
    placar_medio: "Average score",
    em_n_series: "Across {n} series",
    esta_serie: "This series",
    duracao_media: "A series lasts {n} games on average.",
    como_joga: "How each team plays in the {era}",
    estatistica: "Stat",
    quem_carregou: "Who carried the series",
    por_jogo_do_time: "{time}, per game",
    outra_era: "Play in another era",
    rodape_revelacao: "Odds from 10,000 simulated series with the same teams, era and home court.",
    zebra: "Upset!",
    logica: "Chalk",
    era_zebra: "Before the series, the {time} were given only {chance} odds.",
    era_favorito: "The {time} were the favorites, at {chance}.",
    chances: "Each team's chance: {a} vs {b}",
    como_termina: "How the series usually ends",
    vence: "{time} wins",
    o_que_aconteceu: "outlined: what happened",
    estilo_ritmo: "Possessions per game",
    estilo_efg: "Effective field goal % (eFG)",
    estilo_volume_de_3: "Share of shots from 3",
    estilo_desperdicios: "Turnover rate",
    estilo_rebote_ofensivo: "Offensive rebound rate",
    estilo_lances_livres: "Free throws per shot",
    estilo_efg_cedido: "Opponent eFG allowed",
    estilo_desperdicios_forcados: "Turnovers forced",
    estilo_rebote_defensivo: "Defensive rebound rate",
    estilo_forca_extra: "Strength beyond the stats (points)",
  },
  pt: {
    aparencia: "Aparência",
    idioma: "Idioma",
    visual_claro: "Claro",
    visual_escuro: "Escuro",
    visual_era: "Da era",
    voltar_ao_inicio: "What If Hoops, voltar ao início",
    ao_vivo: "AO VIVO",
    slogan: "Qualquer time. Qualquer era. Melhor de 7.",
    nao_oficial: "é um projeto não oficial, sem vínculo com a NBA.",
    acordando: "Acordando o simulador. Depois de um tempo parado, isso pode levar até um minuto.",
    api_local: "A API não respondeu ({erro}). Confira se ela está rodando com {comando} e tente de novo.",
    sem_resposta: "Não foi possível falar com o simulador ({erro}). Espere um pouco e tente de novo.",
    tentar_de_novo: "Tentar de novo",
    muitos_pedidos: "pedidos demais, espere um minuto",
    carregando_temporadas: "Carregando temporadas e eras…",
    time_a: "Time A",
    time_b: "Time B",
    quadra_neutra: "Quadra neutra",
    subtitulo_escolha: "Séries melhor de 7 entre eras",
    chamada: "A série que nunca aconteceu.",
    escolha_a_era: "Escolha a era em que a série é jogada",
    posses_por_jogo: "{n} posses por jogo",
    arremessos_de_3: "{n} dos arremessos são de 3",
    melhor_de_7: "Melhor de 7",
    mando: "Mando de quadra",
    times_aleatorios: "Times aleatórios",
    comecar_serie: "Começar a série",
    rodape_escolha: "As chances de cada time só aparecem quando a série termina.",
    temporada: "Temporada",
    time: "Time",
    campanha: "{campanha} em {temporada}, saldo de {saldo} pontos",
    campeao: "Campeão {temporada}",
    estilo_de_jogo: "Estilo de jogo",
    sem_destaques: "Sem traços marcantes",
    cestinhas: "Cestinhas, pontos por jogo",
    carregando_times: "Carregando os times de {temporada}…",
    montando_serie: "Montando a série nos {era}…",
    serie_empatada: "Série empatada em {a}-{b}",
    vence_serie: "{lider} vence a série por 4-{b}",
    lidera: "{lider} lidera por {a}-{b}",
    ate_sete_jogos: "Até sete jogos, nas condições dos {era}. A série começa quando você quiser.",
    trocar_times: "Trocar times",
    controles: "Controles da série",
    revelar: "Revelar as chances",
    proximo_jogo: "Próximo jogo",
    parar_automatico: "Parar automático",
    automatico: "Automático",
    pular_para_o_fim: "Pular para o fim",
    jogar_de_novo: "Jogar de novo",
    outro_confronto: "Novo confronto",
    // Compartilhar
    compartilhar_resultado: "Compartilhar resultado",
    copiado: "Copiado!",
    copiado_aviso: "Resultado e link copiados para a área de transferência",
    nao_copiou: "Não deu para copiar",
    time_da_temporada: "{nome} de {temporada}",
    compartilhar_resultado_texto: "🏀 O {vencedor} venceu o {perdedor} por {placar} numa série com as regras dos {era}.",
    compartilhar_mvp_texto: "MVP da série: {mvp}, {pts} pontos por jogo.",
    compartilhar_chamada: "Qualquer time, qualquer era. Veja jogo a jogo:",
    rodape_serie: "Uma série possível; jogar de novo dá outra.",
    jogo_n: "Jogo {n}",
    quadra_de: "Em casa: {time}",
    jogo_decisivo: "Jogo de eliminação",
    game_winner: "Cesta da vitória",
    game_winner_quem: "{jogador} a {tempo} do fim",
    game_winner_estouro: "{jogador} no estouro do cronômetro",
    final: "Final",
    lideres_do_jogo: "Líderes do jogo",
    pontos: "pontos",
    rebotes: "rebotes",
    assistencias: "assistências",
    destaques: "Destaques",
    box_completo: "Box score completo",
    jogos_da_serie: "Jogos da série",
    final_ao_vivo: "Final ao vivo",
    nao_precisou: "Não precisou",
    se_preciso: "Se preciso",
    eliminacao: " · eliminação",
    final_apertado: "O jogo {n} vai ser decidido no fim",
    falta_no_periodo: "Faltam {tempo} no {periodo}. Como você quer ver o final?",
    acompanhar: "Acompanhar lance a lance",
    simular_ate_o_fim: "Simular até o fim",
    final_do_jogo: "Final do jogo {n}",
    jogo_ao_vivo: "Jogo {n} · final ao vivo",
    velocidade: "Velocidade",
    pular_fim_do_jogo: "Pular para o fim do jogo",
    quarto: "{n}º Q",
    prorrogacao: "PR",
    prorrogacoes: "{n}ª PR",
    jogador: "Jogador",
    fechar: "Fechar",
    eliminado: "Eliminado",
    titulo_box: "Jogo {n}: {placar}",
    serie_encerrada: "Série encerrada · {era}",
    resultado_da_serie: "Resultado da série",
    venceu_sobre: "{vencedor} sobre {perdedor}",
    jogos_na_era: "{n} jogos nas condições dos {era}.",
    uma_serie: "Uma série simulada",
    mvp: "MVP da série",
    por_jogo: "por jogo",
    simulando: "Simulando 10.000 séries para descobrir quem era o favorito…",
    placar_medio: "Placar médio",
    em_n_series: "Em {n} séries",
    esta_serie: "Esta série",
    duracao_media: "Uma série dura {n} jogos em média.",
    como_joga: "Como cada time joga nos {era}",
    estatistica: "Estatística",
    quem_carregou: "Quem carregou a série",
    por_jogo_do_time: "{time}, por jogo",
    outra_era: "Jogar em outra era",
    rodape_revelacao: "Chances calculadas em 10.000 séries simuladas com os mesmos times, era e mando.",
    zebra: "Zebra!",
    logica: "Deu a lógica",
    era_zebra: "Antes da série, o {time} tinha só {chance} de chance.",
    era_favorito: "O {time} era o favorito, com {chance}.",
    chances: "Chance de cada time: {a} x {b}",
    como_termina: "Como a série costuma terminar",
    vence: "{time} vence",
    o_que_aconteceu: "com contorno: o que aconteceu",
    estilo_ritmo: "Posses por jogo",
    estilo_efg: "Aproveitamento efetivo (eFG%)",
    estilo_volume_de_3: "Arremessos de 3",
    estilo_desperdicios: "Desperdícios por posse",
    estilo_rebote_ofensivo: "Rebote ofensivo",
    estilo_lances_livres: "Lances livres por arremesso",
    estilo_efg_cedido: "eFG% cedido",
    estilo_desperdicios_forcados: "Desperdícios forçados",
    estilo_rebote_defensivo: "Rebote defensivo",
    estilo_forca_extra: "Força além das estatísticas (pontos)",
  },
};

// Preenche {campos} do texto. Se algum campo for um elemento (um <Nome>, por exemplo), devolve uma lista para o React.
export function formatar(modelo, campos = {}) {
  const partes = modelo.split(/\{(\w+)\}/);
  if (partes.length === 1) return modelo;
  const valores = partes.map((parte, i) => (i % 2 ? campos[parte] ?? `{${parte}}` : parte));
  if (valores.every((v) => typeof v === "string" || typeof v === "number")) return valores.join("");
  return valores.map((v, i) => createElement(Fragment, { key: i }, v));
}

export function traduzir(idioma, chave, campos) {
  return formatar(TEXTOS[idioma]?.[chave] ?? TEXTOS.en[chave] ?? chave, campos);
}

// t("jogo_n", { n: 3 }) no idioma escolhido.
export function useTexto() {
  const { idioma } = useContext(ContextoIdioma);
  return (chave, campos) => traduzir(idioma, chave, campos);
}

export function useIdioma() {
  return useContext(ContextoIdioma).idioma;
}
