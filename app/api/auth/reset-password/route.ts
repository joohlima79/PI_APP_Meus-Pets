import { clearSession, limitRequest } from "@/lib/auth";
import { resetInput } from "@/lib/auth-input";
import { hashPassword, tokenHash } from "@/lib/password";
import { database } from "@/lib/storage";
import { ApiError, authBody, json, fail } from "@/lib/http";
const invalid = () => new ApiError(400, "Este link expirou ou já foi usado. Solicite um novo e-mail.");
export async function POST(request: Request) {
  try {
    const input = resetInput.parse(await authBody(request));
    await limitRequest(request, "reset");
    const token = await tokenHash(input.token);
    const reset = await database().prepare(`SELECT r.account_id AS accountId, r.base_version AS version
      FROM password_resets r JOIN auth_accounts a ON a.id = r.account_id
      WHERE r.token_hash = ? AND r.expires_at > ? AND r.used_at IS NULL AND a.auth_version = r.base_version`)
      .bind(token, Date.now()).first<{ accountId: string; version: number }>();
    if (!reset) throw invalid();
    const hash = await hashPassword(input.password), now = Date.now();
    const result = await database().batch([
      database().prepare(`UPDATE auth_accounts SET password_hash = ?, auth_version = auth_version + 1, updated_at = ?
        WHERE id = ? AND auth_version = ? AND EXISTS (SELECT 1 FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?)`)
        .bind(hash, new Date(now).toISOString(), reset.accountId, reset.version, token, now),
      database().prepare(`UPDATE password_resets SET used_at = ? WHERE account_id = ? AND used_at IS NULL
        AND EXISTS (SELECT 1 FROM auth_accounts WHERE id = ? AND password_hash = ? AND auth_version = ?)`)
        .bind(now, reset.accountId, reset.accountId, hash, reset.version + 1),
      database().prepare(`DELETE FROM auth_sessions WHERE account_id = ? AND auth_version <= ?
        AND EXISTS (SELECT 1 FROM auth_accounts WHERE id = ? AND password_hash = ? AND auth_version = ?)`)
        .bind(reset.accountId, reset.version, reset.accountId, hash, reset.version + 1),
    ]);
    if (!result[0].meta.changes) throw invalid();
    return clearSession(json({ ok: true }));
  } catch (error) { return fail(error); }
}
