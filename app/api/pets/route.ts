import { z } from "zod";
import { database,bucket,identity,json,fail,ApiError } from "@/lib/server";
const schema=z.object({name:z.string().trim().min(1,"Informe o nome do pet.").max(80),species:z.enum(["CAO","GATO","OUTRO"]),breed:z.string().trim().max(100).default("Sem raça definida"),age:z.union([z.literal(""),z.coerce.number().int().min(0).max(1200)]),weight:z.union([z.literal(""),z.coerce.number().min(0.001,"O peso mínimo é 0,001 kg.").max(9999)])});
export async function POST(request:Request){let key:string|null=null;try{
  const owner=await identity(request);
  if(!await database().prepare("SELECT owner FROM guardians WHERE owner=?").bind(owner).first())throw new ApiError(409,"Cadastre o dono antes de adicionar um pet.");
  if(Number(request.headers.get("content-length")||0)>6_000_000)throw new ApiError(413,"Use uma foto de até 5 MB.");
  const form=await request.formData();const data=schema.parse(Object.fromEntries(["name","species","breed","age","weight"].map(k=>[k,form.get(k==="age"?"ageMonths":k)??""])));
  const photo=form.get("photo");const id=crypto.randomUUID();const now=new Date().toISOString();
  if(photo instanceof File && photo.size){
    if(photo.size>5_242_880)throw new ApiError(413,"A foto precisa ter no máximo 5 MB.");
    const bytes=await photo.arrayBuffer();const b=new Uint8Array(bytes);
    const type=b[0]===255&&b[1]===216&&b[2]===255?"image/jpeg":b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71?"image/png":String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP"?"image/webp":null;
    if(!type)throw new ApiError(400,"Escolha uma foto JPG, PNG ou WebP.");
    key="pets/"+id+"/"+crypto.randomUUID();await bucket().put(key,bytes,{httpMetadata:{contentType:type}});
  }
  const grams=data.weight===""?null:Math.round(Number(data.weight)*1000);
  const statements=[database().prepare("INSERT INTO pets (id,owner,name,species,breed,age_months,weight_grams,weight_date,photo_key,tag,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(id,owner,data.name,data.species,data.breed||"Sem raça definida",data.age===""?null:data.age,grams,grams?now.slice(0,10):null,key,crypto.randomUUID(),now)];
  if(grams)statements.push(database().prepare("INSERT INTO care (id,owner,pet_id,kind,title,date,value,created_at) VALUES (?,?,?,'WEIGHT','Peso no cadastro',?,?,?)").bind(crypto.randomUUID(),owner,id,now.slice(0,10),grams,now));
  await database().batch(statements);return json({id},201);
}catch(e){if(key)await bucket().delete(key).catch(()=>{});return fail(e);}}
