import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { catalogForm, uploadCatalogPhoto } from "@/lib/catalog-editor";
import { database, bucket } from "@/lib/storage";
import { ApiError, authBody, json, fail } from "@/lib/http";
type Context={params:Promise<{id:string}>};
export async function PUT(request:Request,{params}:Context){let key:string|null=null;try{
  await requireAdmin(request);const {id}=await params;const {data,photo,version}=await catalogForm(request);
  const old=await database().prepare("SELECT photo_key FROM catalog_entries WHERE id=? AND deleted=0 AND version=?").bind(id,version).first<{photo_key:string|null}>();
  if(!old)throw new ApiError(409,"Este perfil mudou. Feche o formulário e atualize a lista.");
  key=await uploadCatalogPhoto(photo,id);
  const result=await database().prepare(`UPDATE catalog_entries SET name=?,species=?,breed=?,age=?,sex=?,size=?,personality=?,description=?,
    photo_key=COALESCE(?,photo_key),position=CASE WHEN ? IS NULL THEN position ELSE '50% 50%' END,
    credit=CASE WHEN ? IS NULL THEN credit ELSE '' END,source=CASE WHEN ? IS NULL THEN source ELSE '' END,
    updated_at=?,version=version+1 WHERE id=? AND deleted=0 AND version=?`)
    .bind(data.name,data.species,data.breed,data.age,data.sex,data.size,data.personality,data.description,key,key,key,key,new Date().toISOString(),id,version).run();
  if(!result.meta.changes)throw new ApiError(409,"Outro administrador alterou este perfil. Atualize a lista.");
  if(key&&old.photo_key)await bucket().delete(old.photo_key).catch(()=>{});
  return json({ok:true});
}catch(e){if(key)await bucket().delete(key).catch(()=>{});return fail(e);}}
export async function DELETE(request:Request,{params}:Context){try{
  await requireAdmin(request);const {id}=await params;const {version}=z.object({version:z.number().int().positive()}).strict().parse(await authBody(request));
  const old=await database().prepare("SELECT photo_key FROM catalog_entries WHERE id=? AND deleted=0 AND version=?").bind(id,version).first<{photo_key:string|null}>();
  const result=await database().prepare("UPDATE catalog_entries SET deleted=1,version=version+1,updated_at=? WHERE id=? AND deleted=0 AND version=?").bind(new Date().toISOString(),id,version).run();
  if(!result.meta.changes)throw new ApiError(409,"O perfil mudou ou já foi excluído. Atualize a lista.");
  if(old?.photo_key)await bucket().delete(old.photo_key).catch(()=>{});
  return json({ok:true});
}catch(e){return fail(e);}}
