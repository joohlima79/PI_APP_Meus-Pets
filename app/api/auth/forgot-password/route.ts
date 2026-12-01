import { waitUntil } from "cloudflare:workers";
import { z } from "zod";
import { emailInput } from "@/lib/auth-input";
import { limitRequest } from "@/lib/auth";
import { passwordRecoveryAvailable, sendPasswordReset } from "@/lib/email";
import { ApiError, authBody, json, fail } from "@/lib/http";
export async function POST(request: Request) {
  try {
    const { email } = z.object({ email: emailInput }).strict().parse(await authBody(request));
    await limitRequest(request, "recovery", email);
    if (!passwordRecoveryAvailable()) throw new ApiError(503, "A recuperação por e-mail está indisponível. Entre em contato com a administração do aplicativo.");
    // Identical foreground work and response regardless of whether the account exists.
    waitUntil(sendPasswordReset(email).catch(() => console.error("Password recovery: background task failed.")));
    return json({ ok: true, message: "Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha. Confira também o spam." }, 202);
  } catch (error) { return fail(error); }
}
