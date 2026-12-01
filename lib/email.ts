// SAÍDA DO WORKER: o app também é CLIENTE HTTPS. Para recuperar senha, o Worker abre uma conexão
// TCP/TLS (porta 443) até api.resend.com e envia POST /emails (REST/JSON). DNS resolve o nome, TCP garante a entrega.
import { env } from "cloudflare:workers";
import { database } from "./storage";
import { randomToken, tokenHash } from "./password";

export function emailConfiguration() {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !env.APP_ORIGIN) return null;
  try {
    const origin = new URL(env.APP_ORIGIN);
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) return null;
    return { key: env.RESEND_API_KEY, from: env.EMAIL_FROM, origin: origin.origin };
  } catch { return null; }
}
export function passwordRecoveryAvailable() { return !!emailConfiguration(); }

export async function sendPasswordReset(email: string) {
  const config = emailConfiguration(); if (!config) return;
  const account = await database().prepare("SELECT id, auth_version AS version FROM auth_accounts WHERE email = ?")
    .bind(email).first<{ id: string; version: number }>();
  if (!account) return;
  const token = randomToken(), hash = await tokenHash(token), now = Date.now();
  await database().prepare(`INSERT INTO password_resets (token_hash, account_id, base_version, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)`).bind(hash, account.id, account.version, now + 30 * 60 * 1000, now).run();
  // A fragment keeps the token out of access logs and HTTP Referer headers.
  const link = `${config.origin}/redefinir-senha#token=${token}`;
  const text = `Você pediu para redefinir a senha da sua conta no Meus pets.\n\nCrie uma nova senha por este link:\n${link}\n\nO link vale por 30 minutos e só pode ser usado uma vez.\n\nSe você não pediu esta alteração, ignore esta mensagem. Sua senha continua a mesma.\nNunca envie sua senha por e-mail.`;
  let accepted = false;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(8000),
        headers: { "Authorization": `Bearer ${config.key}`, "Content-Type": "application/json", "Idempotency-Key": `pet-reset-${hash}` },
        body: JSON.stringify({ from: config.from, to: [email], subject: "Crie uma nova senha · Meus pets", text }),
      });
      if (response.ok) { accepted = true; await response.body?.cancel(); break; }
      const status = response.status; await response.body?.cancel();
      if (status < 500 && status !== 429) break;
    }
  } catch { /* Never log the provider response or a link containing the token. */ }
  if (!accepted) {
    await database().prepare("DELETE FROM password_resets WHERE token_hash = ?").bind(hash).run();
    console.error("Password recovery: email provider did not accept the message.");
  }
}
