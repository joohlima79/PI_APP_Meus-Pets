import { getAccount } from "./auth";
import { ApiError, assertSameOrigin } from "./http";
import { database } from "./storage";
export { database, bucket } from "./storage";
export { ApiError, json, fail } from "./http";
export async function identity(request?:Request){
  if(request)assertSameOrigin(request);
  const user=await getAccount(request);
  if(!user)throw new ApiError(401,"Sua sessão terminou. Entre com seu e-mail e senha para continuar.");
  return user.owner;
}
export async function ownedPet(owner:string,id:string){
  const pet=await database().prepare("SELECT * FROM pets WHERE id = ? AND owner = ?").bind(id,owner).first<Record<string,unknown>>();
  if(!pet)throw new ApiError(404,"Pet não encontrado."); return pet;
}
