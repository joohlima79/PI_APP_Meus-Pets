// Cabeçalhos de segurança da camada de APLICAÇÃO (HTTP) que protegem o TRANSPORTE (HTTPS/TLS).
// Fonte única para as respostas JSON da API (lib/http.ts). O mesmo conjunto é declarado em
// next.config.ts para as páginas HTML; tests/network.integration.mjs garante que os dois não divergem.
export const securityHeaders: Record<string, string> = {
  // HSTS: após o 1º acesso, o navegador só usa HTTPS (porta 443), evitando downgrade para HTTP (porta 80).
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  // Impede o navegador de "adivinhar" o tipo do conteúdo (ex.: JSON tratado como script).
  "X-Content-Type-Options": "nosniff",
  // Impede que o app seja exibido dentro de <iframe> de outro site (clickjacking).
  "X-Frame-Options": "DENY",
  // Não envia a URL de origem em links externos (tokens de ficha pública não vazam).
  "Referrer-Policy": "no-referrer",
  // O app não usa câmera, microfone nem geolocalização.
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
