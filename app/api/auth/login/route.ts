import { z } from "zod";
import { isAdmin } from "@/lib/admin";
import { emailInput } from "@/lib/auth-input";
import { limitRequest, sessionResponse, sessionToken, type Account } from "@/lib/auth";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/password";
import { database } from "@/lib/storage";
import { ApiError, authBody, fail } from "@/lib/http";
export async function POST(request: Request) {
  try {
    const input = z.object({ email: emailInput, password: z.string().min(1).max(128), adminOnly: z.boolean().optional() }).strict().parse(await authBody(request));
    await limitRequest(request, "login", input.email);
    const account = await database().prepare("SELECT id, email, name, owner_key AS owner, password_hash AS passwordHash, auth_version AS authVersion FROM auth_accounts WHERE email = ?")
      .bind(input.email).first<Account & { passwordHash: string }>();
    const valid = await verifyPassword(input.password, account?.passwordHash || DUMMY_PASSWORD_HASH);
    if (!account || !valid) throw new ApiError(401, "E-mail ou senha incorretos. Confira e tente novamente.");
    if (input.adminOnly && !isAdmin(account)) throw new ApiError(403, "Esta conta não tem acesso de administrador.");
    return await sessionResponse(account, sessionToken(request.headers.get("cookie")));
  } catch (error) { return fail(error); }
}
