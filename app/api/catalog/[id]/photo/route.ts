import { database,bucket } from "@/lib/storage";
import { ApiError,fail } from "@/lib/http";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){try{
  const {id}=await params;const pet=await database().prepare("SELECT photo_key FROM catalog_entries WHERE id=? AND deleted=0").bind(id).first<{photo_key:string|null}>();
  if(!pet?.photo_key)throw new ApiError(404,"Foto não encontrada.");
  const photo=await bucket().get(pet.photo_key);if(!photo)throw new ApiError(404,"Foto não encontrada.");
  return new Response(photo.body,{headers:{"Content-Type":photo.httpMetadata?.contentType||"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}catch(e){return fail(e);}}
