import { z } from "zod";
import { authBody } from "@/lib/http";
import { database,identity,ownedPet,json,fail,ApiError } from "@/lib/server";
const schema=z.object({petId:z.string().uuid(),kind:z.enum(["WEIGHT","VACCINE","REMINDER"]),title:z.string().trim().max(100).default(""),date:z.string(),value:z.coerce.number().optional(),nextAt:z.string().optional(),frequency:z.coerce.number().int().min(1).max(8760).optional()});
function dateValid(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export async function POST(request:Request){try{
  const owner=await identity(request);const d=schema.parse(await request.json());await ownedPet(owner,d.petId);
  const now=new Date().toISOString();let date=d.date,title=d.title,value:number|null=null,next:string|null=null,freq:number|null=null;
  if(d.kind==="REMINDER"){
    if(!["AGUA","COMIDA","REMEDIO"].includes(title)||!d.frequency||!d.nextAt||isNaN(Date.parse(d.nextAt)))throw new ApiError(400,"Informe o tipo, a frequência e o primeiro aviso.");
    next=new Date(d.nextAt).toISOString();if(next<=now)throw new ApiError(400,"Escolha um horário futuro para o primeiro aviso.");
    date=next;freq=d.frequency;
  }else{
    if(!dateValid(date)||date>now.slice(0,10))throw new ApiError(400,"Informe uma data válida que não esteja no futuro.");
    if(d.kind==="WEIGHT"){
      if(!d.value||d.value<0.001||d.value>9999)throw new ApiError(400,"Informe um peso entre 0,001 e 9999 kg.");
      value=Math.round(d.value*1000);title="Registro de peso";
    }else{
      if(!title)throw new ApiError(400,"Informe o nome da vacina.");
      if(d.nextAt){if(!dateValid(d.nextAt)||d.nextAt<date)throw new ApiError(400,"Próxima dose não pode anteceder a aplicação.");next=d.nextAt;}
    }
  }
  const id=crypto.randomUUID();const statements=[database().prepare("INSERT INTO care (id,owner,pet_id,kind,title,date,value,next_at,frequency,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(id,owner,d.petId,d.kind,title,date,value,next,freq,now)];
  if(d.kind==="WEIGHT")statements.push(database().prepare("UPDATE pets SET weight_grams=?,weight_date=? WHERE id=? AND owner=? AND (weight_date IS NULL OR weight_date <= ?)").bind(value,date,d.petId,owner,date));
  await database().batch(statements);return json({id},201);
}catch(e){return fail(e);}}

export async function PATCH(request:Request){try{
  const owner=await identity(request);const d=z.union([z.object({id:z.string().uuid(),completed:z.literal(true)}).strict(),z.object({id:z.string().uuid(),active:z.boolean()}).strict()]).parse(await request.json());
  if("completed" in d){
    const row=await database().prepare("SELECT next_at,frequency,active FROM care WHERE id=? AND owner=? AND kind='REMINDER'").bind(d.id,owner).first<{next_at:string;frequency:number;active:number}>();
    if(!row)throw new ApiError(404,"Lembrete não encontrado.");
    const now=Date.now(),scheduled=Date.parse(row.next_at),period=row.frequency*3600000;
    if(!row.active||scheduled>now)throw new ApiError(409,"Este lembrete já está atualizado ou pausado.");
    const next=new Date(scheduled+(Math.floor((now-scheduled)/period)+1)*period).toISOString();
    const changed=await database().prepare("UPDATE care SET next_at=? WHERE id=? AND owner=? AND next_at=? AND active=1").bind(next,d.id,owner,row.next_at).run();
    if(!changed.meta.changes)throw new ApiError(409,"Lembrete atualizado em outra janela. Recarregue a lista.");
    return json({ok:true,nextAt:next});
  }
  const result=await database().prepare("UPDATE care SET active=? WHERE id=? AND owner=? AND kind='REMINDER'").bind(d.active?1:0,d.id,owner).run();
  if(!result.meta.changes)throw new ApiError(404,"Lembrete não encontrado.");return json({ok:true});
}catch(e){return fail(e);}}


export async function DELETE(request: Request) { try {
  const owner = await identity(request);
  const { id } = z.object({ id: z.string().uuid() }).strict().parse(await authBody(request));
  // A normal account may remove only its own reminders, never health records.
  const result = await database().prepare("DELETE FROM care WHERE id=? AND owner=? AND kind='REMINDER' AND EXISTS (SELECT 1 FROM pets WHERE pets.id=care.pet_id AND pets.owner=?)")
    .bind(id, owner, owner).run();
  if (!result.meta.changes) throw new ApiError(404, "Lembrete não encontrado na sua conta.");
  return json({ ok: true });
} catch (error) { return fail(error); } }
