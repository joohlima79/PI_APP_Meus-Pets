"use client";
import { useId, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyMedia, EmptyContent } from "@/components/ui/empty";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Weight, Plus, TrendingUp, TrendingDown, Minus, Syringe, CalendarDays, Check, Clock3 } from "lucide-react";
import { type Care, type Pet } from "@/lib/catalog";
import { latestVaccines, vaccineSchedule, weightChange, weightRange, weightSeries } from "@/lib/health";
import { dateLabel, kg, localDate, PetPhoto } from "./pet-ui";

function shortDate(timestamp:number){return new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"short",timeZone:"UTC"}).format(new Date(timestamp));}
function number(value:number){return value.toLocaleString("pt-BR",{maximumFractionDigits:2});}

export function WeightChart({pet,care,onAdd}:{pet:Pet;care:Care[];onAdd:()=>void}) {
  const [period,setPeriod]=useState("all");const [start,setStart]=useState("");const [end,setEnd]=useState("");
  const uid=useId().replace(/[^a-zA-Z0-9]/g,"");const series=weightSeries(care,pet.id);const points=weightRange(series,start,end);const change=weightChange(points);const first=points[0],last=points[points.length-1];
  function preset(value:string){setPeriod(value);if(value==="all"){setStart("");setEnd("");return;}const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-Number(value)+1);setStart(localDate(d));setEnd(localDate());}
  const invalidRange=!!start&&!!end&&start>end;
  const ChangeIcon=change&&change.grams>0?TrendingUp:change&&change.grams<0?TrendingDown:Minus;
  return <section className="weight-panel"><div className="health-section-header"><div><p className="eyebrow">EVOLUÇÃO DO PESO</p><h2>Peso de {pet.name}</h2></div><Button variant="outline" className="health-add" onClick={onAdd}><Plus size={18}/> Registrar peso</Button></div>
    <div className="weight-summary"><div className="weight-current"><span>Último peso registrado</span><strong>{pet.weightGrams!==null?<>{number(pet.weightGrams/1000)} <small>kg</small></>:"—"}</strong><p>{pet.weightDate?dateLabel(pet.weightDate):"Adicione a primeira pesagem"}</p></div><div className={"weight-change "+(change&&change.grams>0?"up":change&&change.grams<0?"down":"stable")}><ChangeIcon/><span>{change?<><strong>{change.grams>0?"+":""}{number(change.grams/1000)} kg</strong><small>{change.percent>0?"+":""}{number(change.percent)}% no período</small></>:<><strong>Compare as pesagens</strong><small>A variação aparece a partir de 2 datas.</small></>}</span></div></div>
    <div className="weight-periods" aria-label="Período do gráfico">{[{value:"all",label:"Todo histórico"},{value:"3",label:"3 meses"},{value:"6",label:"6 meses"},{value:"12",label:"12 meses"}].map(p=><button key={p.value} aria-pressed={period===p.value} className={period===p.value?"selected":""} onClick={()=>preset(p.value)}>{p.label}</button>)}</div>
    <div className="weight-dates"><label>De<input aria-label="Data inicial do gráfico" type="date" value={start} max={end||undefined} onChange={e=>{setStart(e.target.value);setPeriod("custom");}}/></label><span>→</span><label>Até<input aria-label="Data final do gráfico" type="date" value={end} min={start||undefined} onChange={e=>{setEnd(e.target.value);setPeriod("custom");}}/></label></div>
    {invalidRange?<p role="alert" className="form-error">A data inicial precisa ser anterior à data final.</p>:points.length?<>
      <figure className="weight-figure" aria-label={"Gráfico do peso de "+pet.name+", "+points.length+" datas de pesagem"}>
        <span className="chart-unit">Peso (kg)</span><ChartContainer className="weight-chart" config={{weight:{label:"Peso",color:"#df551d"}}}>
          <AreaChart accessibilityLayer data={points} margin={{top:14,right:12,bottom:2,left:0}}>
            <defs><linearGradient id={"weight-fill-"+uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f5843a" stopOpacity={0.35}/><stop offset="100%" stopColor="#f5843a" stopOpacity={0.025}/></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="#e3e8df" strokeDasharray="4 4"/>
            <XAxis dataKey="timestamp" type="number" scale="time" domain={points.length===1?[first.timestamp-86400000,first.timestamp+86400000]:["dataMin","dataMax"]} tickFormatter={shortDate} axisLine={false} tickLine={false} minTickGap={42} tickMargin={12}/>
            <YAxis domain={[0,"auto"]} tickFormatter={number} width={43} axisLine={false} tickLine={false} tickMargin={8}/>
            <ChartTooltip content={<ChartTooltipContent className="weight-tooltip" labelFormatter={(_value,payload)=>payload?.[0]?.payload?.date?dateLabel(payload[0].payload.date):"Pesagem"} formatter={value=><strong>{number(Number(value))} kg</strong>}/>}/>
            <Area type="linear" dataKey="weight" name="Peso" stroke="#dc511b" strokeWidth={3} fill={"url(#weight-fill-"+uid+")"} isAnimationActive={false} dot={{r:4,fill:"#fff",stroke:"#dc511b",strokeWidth:2}} activeDot={{r:6,fill:"#dc511b",stroke:"#fff",strokeWidth:2}}/>
          </AreaChart>
        </ChartContainer><figcaption>{points.length===1?"Primeira pesagem. Registre outra data para acompanhar a evolução.":dateLabel(first.date)+" a "+dateLabel(last.date)+" · "+points.length+" datas de pesagem"}</figcaption>
      </figure>
      <details className="weight-records"><summary>Ver valores e datas</summary><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Peso</TableHead><TableHead>Variação</TableHead></TableRow></TableHeader><TableBody>{points.map((point,i)=>{const delta=i?point.grams-points[i-1].grams:null;return <TableRow key={point.date}><TableCell>{dateLabel(point.date)}</TableCell><TableCell>{kg(point.grams)}</TableCell><TableCell>{delta===null?"—":(delta>0?"+":"")+number(delta/1000)+" kg"}</TableCell></TableRow>;})}</TableBody></Table><p>Se houver mais de uma pesagem na mesma data, o gráfico usa o último registro desse dia.</p></details>
    </>:<Empty className="health-empty"><EmptyHeader><EmptyMedia variant="icon"><Weight/></EmptyMedia><EmptyTitle>{series.length?"Sem pesagens neste período":"A evolução começa aqui"}</EmptyTitle><EmptyDescription>{series.length?"Escolha outras datas para ver os registros de "+pet.name+".":"Registre o peso de "+pet.name+". Cada nova data vira um ponto no gráfico."}</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" className="action-button" onClick={series.length?()=>preset("all"):onAdd}>{series.length?"Ver todo histórico":<><Plus/> Registrar primeira pesagem</>}</Button></EmptyContent></Empty>}
  </section>;
}

export function VaccinationWallet({pet,care,onAdd}:{pet:Pet;care:Care[];onAdd:()=>void}) {
  const today=localDate();const latest=latestVaccines(care,pet.id);const history=care.filter(c=>c.petId===pet.id&&c.kind==="VACCINE").sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||"").localeCompare(a.createdAt||""));
  const dated=latest.filter(c=>!!c.nextAt);const overdue=dated.filter(c=>c.nextAt!<today).length;
  const upcoming=dated.filter(c=>c.nextAt!>=today).sort((a,b)=>a.nextAt!.localeCompare(b.nextAt!))[0];
  return <section className="vaccination-panel"><div className="health-section-header"><div><p className="eyebrow">CARTEIRA DE VACINAÇÃO</p><h2>Vacinas de {pet.name}</h2></div><Button variant="outline" className="health-add" onClick={onAdd}><Plus size={18}/> Registrar vacina</Button></div>
    <div className="vaccine-summary"><div><span className="care-action-icon green"><Syringe/></span><strong>{history.length}</strong><span>aplicações registradas</span></div><div><span className="care-action-icon orange"><CalendarDays/></span><strong>{upcoming?dateLabel(upcoming.nextAt!).replace(/ de /g," "):"—"}</strong><span>{upcoming?"próxima data · "+upcoming.title:"sem próxima data"}</span></div>{overdue>0&&<div className="vaccine-overdue-summary"><span className="care-action-icon orange"><Clock3/></span><strong>{overdue}</strong><span>{overdue===1?"data prevista passou":"datas previstas passaram"}</span></div>}</div>
    {latest.length?<><div className="vaccine-grid">{latest.map(item=>{const status=vaccineSchedule(item.nextAt,today);return <article key={item.id} className={"vaccine-card "+status.kind}><div className="vaccine-card-top"><span className="vaccine-shield"><Syringe/></span><span className={"vaccine-status "+status.kind}>{status.label}</span></div><h3>{item.title}</h3><div className="vaccine-dates"><div><Check size={17}/><span>Última aplicação<strong>{dateLabel(item.date)}</strong></span></div><div><CalendarDays size={17}/><span>Próxima dose<strong>{item.nextAt?dateLabel(item.nextAt):"Não informada"}</strong></span></div></div></article>;})}</div><h3 className="small-section-title">Linha do tempo das aplicações</h3><ol className="vaccine-timeline">{history.map(item=><li key={item.id}><span className="timeline-marker"><Check size={15}/></span><div><time dateTime={item.date}>{dateLabel(item.date)}</time><strong>{item.title}</strong><span>Aplicação registrada para {pet.name}</span></div></li>)}</ol><p className="health-caption">As datas refletem os registros que você informou. A carteira não substitui o comprovante emitido pelo veterinário.</p></>:<Empty className="health-empty"><EmptyHeader><EmptyMedia variant="icon"><Syringe/></EmptyMedia><EmptyTitle>A carteirinha de {pet.name}</EmptyTitle><EmptyDescription>Guarde as aplicações e as próximas datas em um só lugar.</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" className="action-button" onClick={onAdd}><Plus/> Registrar primeira vacina</Button></EmptyContent></Empty>}
  </section>;
}

export function HealthDashboard({pets,care,initialPetId,initialTab="weight",onAdd}:{pets:Pet[];care:Care[];initialPetId?:string;initialTab?:string;onAdd:(kind:"WEIGHT"|"VACCINE",id:string)=>void}) {
  const [petId,setPetId]=useState(initialPetId||pets[0]?.id||"");const [tab,setTab]=useState(initialTab);const pet=pets.find(p=>p.id===petId)||pets[0];
  if(!pet)return null;
  return <div className="health-dashboard"><div className="health-pet-picker"><PetPhoto pet={pet}/><div><label htmlFor="health-selected-pet">Acompanhando os cuidados de</label><Select value={pet.id} onValueChange={setPetId}><SelectTrigger id="health-selected-pet"><SelectValue/></SelectTrigger><SelectContent>{pets.map(p=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div></div><Tabs value={tab} onValueChange={setTab}><TabsList className="health-tabs"><TabsTrigger value="weight"><Weight size={19}/> Peso</TabsTrigger><TabsTrigger value="vaccines"><Syringe size={19}/> Vacinas</TabsTrigger></TabsList><TabsContent value="weight"><WeightChart key={pet.id} pet={pet} care={care} onAdd={()=>onAdd("WEIGHT",pet.id)}/></TabsContent><TabsContent value="vaccines"><VaccinationWallet pet={pet} care={care} onAdd={()=>onAdd("VACCINE",pet.id)}/></TabsContent></Tabs></div>;
}
