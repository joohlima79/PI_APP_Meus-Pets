import { z } from "zod";
import { ApiError } from "./http";
import { bucket } from "./storage";
const fields = ["name","species","breed","age","sex","size","personality","description"] as const;
const schema = z.object({name:z.string().trim().min(1).max(80),species:z.enum(["CAO","GATO","OUTRO"]),breed:z.string().trim().min(1).max(100),age:z.string().trim().min(1).max(40),sex:z.enum(["Fêmea","Macho","Não informado"]),size:z.enum(["Porte pequeno","Porte médio","Porte grande"]),personality:z.string().trim().max(120),description:z.string().trim().max(1200)});
export async function catalogForm(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data") || !request.body) throw new ApiError(400,"Use o formulário para enviar o perfil.");
  const reader=request.body.getReader(), chunks:Uint8Array[]=[]; let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>6_000_000){void reader.cancel();throw new ApiError(413,"Use uma foto de até 5 MB.");}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const form=await new Response(bytes,{headers:{"Content-Type":request.headers.get("content-type")!}}).formData();
  const data=schema.parse(Object.fromEntries(fields.map(k=>[k,form.get(k)??""])));
  const version=z.coerce.number().int().positive().parse(form.get("version")||1);
  return {data,version,photo:form.get("photo")};
}
export async function uploadCatalogPhoto(photo:FormDataEntryValue|null,id:string) {
  if (!(photo instanceof File) || !photo.size) return null;
  if(photo.size>5_242_880)throw new ApiError(413,"A foto deve ter até 5 MB.");
  const bytes=await photo.arrayBuffer(), b=new Uint8Array(bytes);
  const type=b[0]===255&&b[1]===216&&b[2]===255?"image/jpeg":b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10?"image/png":String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP"?"image/webp":null;
  if(!type)throw new ApiError(400,"Escolha uma foto JPG, PNG ou WebP.");
  const key="catalog/"+id+"/"+crypto.randomUUID();await bucket().put(key,bytes,{httpMetadata:{contentType:type}});return key;
}
