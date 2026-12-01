import type { Care } from "./catalog";
export type WeightPoint = { date:string;timestamp:number;weight:number;grams:number };
export function weightSeries(care:Care[], petId:string):WeightPoint[] {
  const byDate=new Map<string,WeightPoint>();
  const rows=care.filter(c=>c.petId===petId&&c.kind==="WEIGHT"&&c.value!==null&&c.value>0)
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||"").localeCompare(b.createdAt||"")||a.id.localeCompare(b.id));
  for(const row of rows)byDate.set(row.date,{date:row.date,timestamp:Date.parse(row.date+"T12:00:00Z"),weight:row.value!/1000,grams:row.value!});
  return [...byDate.values()];
}
export function weightRange(points:WeightPoint[],start:string,end:string){return points.filter(p=>(!start||p.date>=start)&&(!end||p.date<=end));}
export function weightChange(points:WeightPoint[]){if(points.length<2)return null;const first=points[0].grams,last=points[points.length-1].grams;return {grams:last-first,percent:((last-first)/first)*100};}
export function latestVaccines(care:Care[],petId:string){
  const byName=new Map<string,Care>();
  for(const item of care.filter(c=>c.petId===petId&&c.kind==="VACCINE").sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||"").localeCompare(a.createdAt||"")||b.id.localeCompare(a.id))){const key=item.title.trim().toLocaleLowerCase("pt-BR");if(!byName.has(key))byName.set(key,item);}
  return [...byName.values()].sort((a,b)=>(a.nextAt||"9999").localeCompare(b.nextAt||"9999"));
}
export function vaccineSchedule(next:string|null,today:string){
  if(!next)return {kind:"none" as const,label:"Sem próxima data",days:null};
  const days=Math.round((Date.parse(next+"T12:00:00Z")-Date.parse(today+"T12:00:00Z"))/86400000);
  if(days<0)return {kind:"overdue" as const,label:"Data prevista passou",days};
  if(days===0)return {kind:"today" as const,label:"Data prevista: hoje",days};
  return {kind:"scheduled" as const,label:days<=30?"Em "+days+(days===1?" dia":" dias"):"Próxima dose agendada",days};
}
