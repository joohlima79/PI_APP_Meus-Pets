import { requireAdmin } from "@/lib/admin";
import { database } from "@/lib/storage";
import { json,fail } from "@/lib/http";
export async function GET(request:Request){try{
  await requireAdmin(request);const cursor=new URL(request.url).searchParams.get("cursor")||"";
  const rows=await database().prepare(`SELECT a.id,a.name,a.email,a.created_at AS createdAt,g.name AS guardianName,g.phone,
    (SELECT COUNT(*) FROM pets p WHERE p.owner=a.owner_key) AS petCount
    FROM auth_accounts a LEFT JOIN guardians g ON g.owner=a.owner_key WHERE a.id>? ORDER BY a.id LIMIT 51`).bind(cursor).all();
  const items=rows.results.slice(0,50);return json({items,nextCursor:rows.results.length>50?items.at(-1)?.id:null});
}catch(e){return fail(e);}}
