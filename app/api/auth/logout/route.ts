import { clearSession, sessionToken } from "@/lib/auth";
import { tokenHash } from "@/lib/password";
import { database } from "@/lib/storage";
import { assertSameOrigin, json, fail } from "@/lib/http";
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const token = sessionToken(request.headers.get("cookie"));
    if (token) await database().prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await tokenHash(token)).run();
    return clearSession(json({ ok: true }));
  } catch (error) { return fail(error); }
}
