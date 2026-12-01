import type { Metadata } from "next";
import AuthScreen from "../auth-screen";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nova senha · Meus pets", referrer: "no-referrer", robots: { index: false, follow: false } };
export default function ResetPassword() { return <AuthScreen mode="reset" />; }
