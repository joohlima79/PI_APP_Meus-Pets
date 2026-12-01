// CAMADA DE APLICAÇÃO (TCP/IP): define o formato das mensagens HTTP da API REST do app.
//  - respostas em JSON com códigos de status HTTP (200, 201, 401, 403, 404, 429, 503...);
//  - Cache-Control "private, no-store": dados do tutor nunca ficam em cache de proxies;
//  - cabeçalhos de segurança (HSTS etc.) em lib/security-headers.ts, ligados ao HTTPS/TLS (transporte).
import { ZodError } from "zod";
import { securityHeaders } from "./security-headers";
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { ...securityHeaders, "Cache-Control": "private, no-store" } });
}
export function fail(error: unknown) {
  if (error instanceof ApiError) return json({ error: error.message }, error.status);
  if (error instanceof ZodError) return json({ error: error.issues[0]?.message || "Revise os campos." }, 400);
  if (error instanceof SyntaxError) return json({ error: "Não foi possível ler os dados enviados." }, 400);
  // Never log request bodies, addresses, passwords, cookies, or reset tokens.
  console.error("Falha na operação do aplicativo", error instanceof Error ? error.name : "Unknown");
  return json({ error: "Não foi possível salvar ou carregar agora. Tente novamente; seus campos continuam preenchidos." }, 503);
}
// Anti-CSRF na camada de aplicação: escritas (POST/PATCH/DELETE) só valem se o cabeçalho Origin for o do próprio app.
export function assertSameOrigin(request: Request) {
  if (["GET", "HEAD"].includes(request.method)) return;
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new ApiError(403, "Reabra o aplicativo e tente novamente.");
  }
}
export async function authBody(request: Request): Promise<unknown> {
  assertSameOrigin(request);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new ApiError(415, "Envie os dados pelo formulário do aplicativo.");
  if (!request.body || Number(request.headers.get("content-length") || 0) > 8192) throw new ApiError(413, "O formulário enviado é muito grande.");
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > 8192) { void reader.cancel(); throw new ApiError(413, "O formulário enviado é muito grande."); }
    chunks.push(value);
  }
  const all = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(all));
}
