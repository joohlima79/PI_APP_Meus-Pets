import { getAccount } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import AuthScreen from "../auth-screen";
import AdminDashboard, { AdminDenied } from "./dashboard";
export const dynamic="force-dynamic";
export default async function AdminPage(){
  const account=await getAccount();
  if(!account)return <AuthScreen admin/>;
  if(!isAdmin(account))return <AdminDenied/>;
  return <AdminDashboard/>;
}
