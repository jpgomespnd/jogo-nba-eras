import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// Cabeçalhos de segurança do site publicado, no formato _headers do Cloudflare Pages. A política de conteúdo só
// deixa o navegador falar com o próprio site, com as fontes do Google, com a API de VITE_API_URL e buscar as
// fotos dos jogadores: as oficiais da NBA (cdn.nba.com) e as livres do Wikimedia (thumb. e upload.wikimedia.org).
function cabecalhosDoSite(urlDaApi) {
  const politica = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data: https://cdn.nba.com https://thumb.wikimedia.org https://upload.wikimedia.org",
    `connect-src 'self' ${urlDaApi ? new URL(urlDaApi).origin : "http://localhost:8000"}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "object-src 'none'",
  ].join("; ");
  return {
    name: "cabecalhos-do-site",
    apply: "build",
    generateBundle() {
      const linhas = [
        "/*",
        `  Content-Security-Policy: ${politica}`,
        "  X-Content-Type-Options: nosniff",
        "  X-Frame-Options: DENY",
        "  Referrer-Policy: strict-origin-when-cross-origin",
        "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
        "  Strict-Transport-Security: max-age=31536000",
        // Arquivos com hash no nome nunca mudam: o navegador pode guardar para sempre.
        "/assets/*",
        "  Cache-Control: public, max-age=31536000, immutable",
      ];
      this.emitFile({ type: "asset", fileName: "_headers", source: linhas.join("\n") + "\n" });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { VITE_API_URL } = loadEnv(mode, process.cwd());
  // No build do Cloudflare Pages (CF_PAGES=1), sem o endereço da API o site sairia quebrado: melhor falhar aqui.
  if (process.env.CF_PAGES && !VITE_API_URL) {
    throw new Error("Defina VITE_API_URL nas variáveis de ambiente do Cloudflare Pages (o endereço da API no Render).");
  }
  return { plugins: [react(), cabecalhosDoSite(VITE_API_URL)] };
});
