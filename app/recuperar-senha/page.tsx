import AuthScreen from "../auth-screen";
import { passwordRecoveryAvailable } from "@/lib/email";
export const dynamic = "force-dynamic";
export default function ForgotPassword() { return <AuthScreen mode="forgot" recoveryAvailable={passwordRecoveryAvailable()} />; }
