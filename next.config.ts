import type { NextConfig } from "next";

// Cabeçalhos de segurança da camada de aplicação/transporte (HTTPS) para as páginas HTML.
// Mantenha idêntico a lib/security-headers.ts (usado nas respostas JSON); o teste de rede confere.
// HSTS força o navegador a usar sempre HTTPS (porta 443) após o primeiro acesso.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
