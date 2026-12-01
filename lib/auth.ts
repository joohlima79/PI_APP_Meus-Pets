// SESSÃO E LIMITE DE TENTATIVAS
//  - Aplicação/Transporte: cookie __Host-pet_session com Secure (só trafega em HTTPS/TLS), HttpOnly e SameSite=Lax.
//  - Rede: o limite de tentativas usa o IP do cliente (cabeçalho CF-Connecting-IP, inserido pela borda Cloudflare
//    ao encaminhar o pacote IP) e o guarda apenas como hash.
import { headers } from "next/headers";
import { database } from "./storage";
import { ApiError, json } from "./http";
import { randomToken, tokenHash } from "./password";
const COOKIE = "__Host-pet_session";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
export type Account = { id: string; email: string; name: string; owner: string; authVersion: number };
export function sessionToken(header: string | null) {
  const value = header?.split(";").map(s => s.trim()).find(s => s.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}
export async function getAccount(request?: Request): Promise<Account | null> {
  const token = sessionToken(request ? request.headers.get("cookie") : (await headers()).get("cookie"));
  if (!token) return null;
  return database().prepare(`SELECT a.id, a.email, a.name, a.owner_key AS owner, a.auth_version AS authVersion
    FROM auth_sessions s JOIN auth_accounts a ON a.id = s.account_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND s.auth_version = a.auth_version`)
    .bind(await tokenHash(token), Date.now()).first<Account>();
}
export async function sessionResponse(account: Account, previousToken?: string | null, status = 200) {
  const raw = randomToken(); const now = Date.now();
  // Do not let an in-flight login undo a password reset.
  const statements = [database().prepare(`INSERT INTO auth_sessions (token_hash, account_id, auth_version, expires_at, created_at)
    SELECT ?, id, auth_version, ?, ? FROM auth_accounts WHERE id = ? AND auth_version = ?`)
    .bind(await tokenHash(raw), now + SESSION_SECONDS * 1000, now, account.id, account.authVersion)];
  if (previousToken) statements.push(database().prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await tokenHash(previousToken)));
  const results = await database().batch(statements);
  if (!results[0].meta.changes) throw new ApiError(401, "Sua senha foi alterada. Entre novamente.");
  const response = json({ ok: true }, status);
  response.headers.set("Set-Cookie", `${COOKIE}=${raw}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}`);
  return response;
}
export function clearSession(response: Response) {
  response.headers.set("Set-Cookie", `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`); return response;
}
export async function rateLimit(scope: string, subject: string, limit: number, seconds: number) {
  const now = Date.now(), window = Math.floor(now / (seconds * 1000));
  const key = await tokenHash(`${scope}:${window}:${subject}`);
  const row = await database().prepare(`INSERT INTO auth_limits (bucket, hits, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 RETURNING hits`)
    .bind(key, (window + 1) * seconds * 1000).first<{ hits: number }>();
  if (!row || row.hits > limit) throw new ApiError(429, "Muitas tentativas. Aguarde alguns minutos e tente novamente.");
}
export async function limitRequest(request: Request, action: string, email?: string) {
  // REDE (IP): CF-Connecting-IP vem da borda Cloudflare, nunca de X-Forwarded-For (que o cliente poderia forjar).
  const ip = request.headers.get("cf-connecting-ip") || "unknown-edge";
  await rateLimit(action + ":ip", ip, action === "login" ? 60 : 15, 900);
  if (email) await rateLimit(action + ":email", email, action === "login" ? 12 : 4, 900);
  await database().batch([
    database().prepare("DELETE FROM auth_limits WHERE bucket IN (SELECT bucket FROM auth_limits WHERE expires_at < ? LIMIT 50)").bind(Date.now()),
    database().prepare("DELETE FROM auth_sessions WHERE token_hash IN (SELECT token_hash FROM auth_sessions WHERE expires_at < ? LIMIT 25)").bind(Date.now()),
    database().prepare("DELETE FROM password_resets WHERE token_hash IN (SELECT token_hash FROM password_resets WHERE expires_at < ? LIMIT 25)").bind(Date.now()),
  ]);
}
