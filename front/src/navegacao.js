import { createContext } from "react";

// Volta para a tela inicial (a escolha dos times) de qualquer tela; usado pela logo do topo.
export const ContextoInicio = createContext(() => {});

// Vai para uma tela pelo nome ("escolha", "diarios", "quem-fez"); usado pelas abas do topo e pelos diários.
export const ContextoNavegar = createContext(() => {});

// Tela aberta agora, para as abas do topo marcarem a seção atual.
export const ContextoTela = createContext("escolha");
