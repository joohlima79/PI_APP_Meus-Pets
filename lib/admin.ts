import { env } from "cloudflare:workers";
import { getAccount, type Account } from "./auth";
import { ApiError, assertSameOrigin } from "./http";
// Only deployment configuration can grant this role. Public registration cannot set it.
export function isAdmin(account: Pick<Account, "id"> | null) {
  return !!account && !!env.ADMIN_ACCOUNT_ID && account.id === env.ADMIN_ACCOUNT_ID;
}
export async function requireAdmin(request?: Request) {
  if (request) assertSameOrigin(request);
  const account = await getAccount(request);
  if (!account) throw new ApiError(401, "Entre com sua conta de administrador.");
  if (!isAdmin(account)) throw new ApiError(403, "Esta ação é exclusiva do administrador.");
  return account;
}
