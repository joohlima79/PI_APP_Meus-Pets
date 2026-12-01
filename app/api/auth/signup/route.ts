import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getAccount, limitRequest, sessionResponse, sessionToken, type Account } from "@/lib/auth";
import { signupInput } from "@/lib/auth-input";
import { hashPassword } from "@/lib/password";
import { database } from "@/lib/storage";
import { ApiError, authBody, fail } from "@/lib/http";
export async function POST(request: Request) {
  try {
    const input = signupInput.parse(await authBody(request));
    await limitRequest(request, "signup", input.email);
    if (await getAccount(request)) throw new ApiError(409, "Você já está na sua conta. Saia antes de criar outra.");
    const legacy = input.linkPrevious ? await getChatGPTUser() : null;
    if (input.linkPrevious && (!legacy || legacy.email.toLowerCase() !== input.email)) throw new ApiError(403, "Entre na conta usada na versão anterior para vincular seus pets.");
    const id = crypto.randomUUID(), owner = legacy?.userId || "pet-account:" + id;
    const existing = await database().prepare("SELECT id FROM auth_accounts WHERE email = ? OR owner_key = ?").bind(input.email, owner).first();
    if (existing) throw new ApiError(409, "Não foi possível criar a conta com esses dados. Tente entrar ou recuperar sua senha.");
    const hash = await hashPassword(input.password), now = new Date().toISOString();
    try {
      await database().batch([
        database().prepare("INSERT INTO auth_accounts (id, email, name, owner_key, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, input.email, input.name, owner, hash, now, now),
        database().prepare("INSERT INTO guardians (owner, name, email, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(owner) DO NOTHING").bind(owner, input.name, input.email, now),
      ]);
    } catch (error) {
      if (error instanceof Error && /UNIQUE constraint/.test(error.message)) throw new ApiError(409, "Não foi possível criar a conta com esses dados. Tente entrar ou recuperar sua senha.");
      throw error;
    }
    const account: Account = { id, owner, email: input.email, name: input.name, authVersion: 0 };
    return await sessionResponse(account, sessionToken(request.headers.get("cookie")), 201);
  } catch (error) { return fail(error); }
}
