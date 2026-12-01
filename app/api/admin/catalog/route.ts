import { requireAdmin } from "@/lib/admin";
import { catalogForm, uploadCatalogPhoto } from "@/lib/catalog-editor";
import { database, bucket } from "@/lib/storage";
import { ApiError, json, fail } from "@/lib/http";
import { getCatalog } from "@/lib/showcase";
export async function GET(request:Request){try{await requireAdmin(request);return json({catalog:await getCatalog()});}catch(e){return fail(e);}}
export async function POST(request:Request){let key:string|null=null;try{
  await requireAdmin(request);const {data,photo}=await catalogForm(request);const id=crypto.randomUUID(),now=new Date().toISOString();
  key=await uploadCatalogPhoto(photo,id);if(!key)throw new ApiError(400,"Adicione uma foto para o novo perfil.");
  await database().prepare(`INSERT INTO catalog_entries (id,name,species,breed,age,sex,size,personality,description,photo_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id,data.name,data.species,data.breed,data.age,data.sex,data.size,data.personality,data.description,key,now,now).run();
  return json({id},201);
}catch(e){if(key)await bucket().delete(key).catch(()=>{});return fail(e);}}
