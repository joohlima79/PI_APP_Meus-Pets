import { z } from "zod";
import { seedCatalog } from "@/lib/showcase";
import { database,identity,json,fail,ApiError } from "@/lib/server";
export async function POST(request:Request){try{
  const owner=await identity(request);const {petId}=z.object({petId:z.string()}).parse(await request.json());
  await seedCatalog();
  if(!await database().prepare("SELECT id FROM catalog_entries WHERE id=? AND deleted=0").bind(petId).first())throw new ApiError(404,"Perfil não encontrado.");
  await database().prepare("INSERT INTO interests (id,owner,pet_id,created_at) VALUES (?,?,?,?) ON CONFLICT(owner,pet_id) DO NOTHING").bind(crypto.randomUUID(),owner,petId,new Date().toISOString()).run();
  return json({ok:true,simulation:true});
}catch(e){return fail(e);}}
