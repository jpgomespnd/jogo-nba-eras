import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./temas.css";
import "./index.css";
import App from "./App.jsx";
import { protegerDoTradutor } from "./tradutor.js";

protegerDoTradutor();

// Contador de visitas do Cloudflare Web Analytics: sem cookies e sem dados pessoais. Só entra no site publicado,
// com o token do painel do Cloudflare na variável VITE_ANALYTICS_TOKEN.
const tokenDoContador = import.meta.env.VITE_ANALYTICS_TOKEN;
if (import.meta.env.PROD && tokenDoContador) {
  const contador = document.createElement("script");
  contador.defer = true;
  contador.src = "https://static.cloudflareinsights.com/beacon.min.js";
  contador.dataset.cfBeacon = JSON.stringify({ token: tokenDoContador });
  document.head.append(contador);
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
