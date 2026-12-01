import { requireAdmin } from "@/lib/admin";
import { database,bucket } from "@/lib/storage";
import { ApiError,fail } from "@/lib/http";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{
  await requireAdmin(request);const {id}=await params;const pet=await database().prepare("SELECT photo_key FROM pets WHERE id=?").bind(id).first<{photo_key:string|null}>();
  if(!pet?.photo_key)throw new ApiError(404,"Foto não encontrada.");const photo=await bucket().get(pet.photo_key);if(!photo)throw new ApiError(404,"Foto não encontrada.");
  return new Response(photo.body,{headers:{"Content-Type":photo.httpMetadata?.contentType||"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}catch(e){return fail(e);}}
