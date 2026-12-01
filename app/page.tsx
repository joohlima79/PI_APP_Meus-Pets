import { getAccount } from "@/lib/auth";
import AuthScreen from "./auth-screen";
import AdoteApp from "./adote-app";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params=await searchParams;
  const tag=typeof params.tag==="string"?params.tag:"";
  if(tag)redirect("/tag/"+encodeURIComponent(tag));
  return <PrivateApp startPet={params.novo === "1"} />;
}
async function PrivateApp({ startPet }: { startPet: boolean }) {
  try {
    const user = await getAccount();
    if (!user) return <AuthScreen />;
    return <AdoteApp displayName={user.name} accountEmail={user.email} startPet={startPet} />;
  } catch {
    return <main className="account-message"><h1>Vamos tentar novamente?</h1><p>Não foi possível abrir sua conta agora. Seus cadastros continuam guardados.</p><a href="/">Tentar novamente</a></main>;
  }
}
