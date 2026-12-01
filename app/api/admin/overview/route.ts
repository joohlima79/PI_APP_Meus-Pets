import { requireAdmin } from "@/lib/admin";
import { database } from "@/lib/storage";
import { json,fail } from "@/lib/http";
import { getCatalog,getOrganization } from "@/lib/showcase";
export async function GET(request:Request){try{
  const account=await requireAdmin(request);
  const [totals,organization,catalog]=await Promise.all([
    database().prepare("SELECT (SELECT COUNT(*) FROM auth_accounts) AS users,(SELECT COUNT(*) FROM pets) AS pets").first(),getOrganization(),getCatalog()
  ]);return json({totals,organization,catalog,email:account.email});
}catch(e){return fail(e);}}
