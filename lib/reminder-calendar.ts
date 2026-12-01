import type { Care } from "./catalog";
const names:Record<string,string>={AGUA:"Trocar a água",COMIDA:"Hora da comida",REMEDIO:"Dar o remédio"};
function escaped(value:string){return value.replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");}
function stamp(time:number){return new Date(time).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");}
// Fold at 75 UTF-8 octets without splitting an accented character (RFC 5545).
function fold(line:string){let result="",part="",bytes=0;for(const char of line){const n=new TextEncoder().encode(char).length;if(bytes+n>75){result+=part+"\r\n";part=" ";bytes=1;}part+=char;bytes+=n;}return result+part;}
export function reminderCalendar(item:Care, now=Date.now()){
  if(item.kind!=="REMINDER"||!item.active||!item.nextAt||!item.frequency||!Number.isInteger(item.frequency)||item.frequency<1||item.frequency>8760||!Number.isFinite(Date.parse(item.nextAt)))throw new Error("Ative um lembrete válido antes de adicionar ao calendário.");
  const period=item.frequency*3600000,scheduled=Date.parse(item.nextAt),first=scheduled>now?scheduled:scheduled+(Math.floor((now-scheduled)/period)+1)*period;
  const end=first+30*24*3600000,title=(names[item.title]||"Cuidado")+" · "+item.petName;
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Meus Pets//Cuidados//PT-BR","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  // Explicit occurrences avoid mobile calendar incompatibilities with hourly RRULEs.
  for(let time=first;time<end;time+=period){
    lines.push("BEGIN:VEVENT","UID:"+item.id+"-"+time+"@meus-pets.local","DTSTAMP:"+stamp(now),"DTSTART:"+stamp(time),"DURATION:PT5M","SUMMARY:"+escaped(title),
      "DESCRIPTION:"+escaped("Cuidado do pet. Esta é uma cópia do lembrete por 30 dias a partir do primeiro aviso exportado. Alterações ou pausas no aplicativo não atualizam o calendário. Para cancelar, remova os eventos no calendário."),
      "TRANSP:TRANSPARENT","BEGIN:VALARM","TRIGGER:PT0S","ACTION:DISPLAY","DESCRIPTION:"+escaped(title),"END:VALARM","END:VEVENT");
  }
  lines.push("END:VCALENDAR");return lines.map(fold).join("\r\n")+"\r\n";
}
