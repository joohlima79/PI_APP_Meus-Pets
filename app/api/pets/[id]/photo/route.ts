import { identity,ownedPet,bucket,fail,ApiError } from "@/lib/server";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){try{
  const owner=await identity();const {id}=await params;const pet=await ownedPet(owner,id);
  if(!pet.photo_key)throw new ApiError(404,"Foto não encontrada.");
  const photo=await bucket().get(String(pet.photo_key));if(!photo)throw new ApiError(404,"Foto não encontrada.");
  return new Response(photo.body,{headers:{"Content-Type":photo.httpMetadata?.contentType||"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}catch(e){return fail(e);}}
