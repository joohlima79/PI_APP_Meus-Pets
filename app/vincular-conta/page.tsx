import AuthScreen from "../auth-screen";
import { requireChatGPTUser } from "../chatgpt-auth";
import { database } from "@/lib/storage";
export const dynamic = "force-dynamic";
export default function LinkPrevious() { return <PreviousAccount />; }
async function PreviousAccount() {
  const user = await requireChatGPTUser("/vincular-conta");
  const existing = await database().prepare("SELECT id FROM auth_accounts WHERE owner_key = ?").bind(user.userId).first();
  if (existing) return <main className="account-message"><h1>Sua conta já está vinculada.</h1><p>Entre com o e-mail e a senha do aplicativo para acessar seus pets.</p><a href="/">Entrar no aplicativo</a><a href="/recuperar-senha">Esqueci minha senha</a></main>;
  return <AuthScreen mode="signup" previous={{ name: user.fullName || "", email: user.email }} />;
}
