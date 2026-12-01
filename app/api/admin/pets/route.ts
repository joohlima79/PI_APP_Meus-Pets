import { requireAdmin } from "@/lib/admin";
import { database } from "@/lib/storage";
import { json,fail } from "@/lib/http";
export async function GET(request:Request){try{
  await requireAdmin(request);const params=new URL(request.url).searchParams,cursor=params.get("cursor")||"",account=params.get("account")||"";
  const rows=await database().prepare(`SELECT p.id,p.name,p.species,p.breed,p.age_months AS ageMonths,p.weight_grams AS weightGrams,
    (p.photo_key IS NOT NULL) AS photo,p.created_at AS createdAt,COALESCE(g.name,a.name,'Cadastro anterior') AS ownerName,
    a.email AS ownerEmail,a.id AS accountId
    FROM pets p LEFT JOIN auth_accounts a ON a.owner_key=p.owner LEFT JOIN guardians g ON g.owner=p.owner
    WHERE p.id>? AND (?='' OR a.id=?) ORDER BY p.id LIMIT 51`).bind(cursor,account,account).all();
  const items=rows.results.slice(0,50);return json({items,nextCursor:rows.results.length>50?items.at(-1)?.id:null});
}catch(e){return fail(e);}}
