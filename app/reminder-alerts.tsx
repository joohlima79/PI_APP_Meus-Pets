"use client";
import { useCallback,useEffect,useRef,useState } from "react";
import { Bell,BellRing,CalendarPlus,Check,Volume2,VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from "@/components/ui/dialog";
import { CloseButton,ErrorText,reminderNames } from "./pet-ui";
import type { Care } from "@/lib/catalog";
import { reminderCalendar } from "@/lib/reminder-calendar";

type BrowserWindow=Window & {webkitAudioContext?:typeof AudioContext};
export function useReminderAlarm(items:Care[],now:number){
  const [enabled,setEnabled]=useState(false),[ringing,setRinging]=useState<string[]>([]),[message,setMessage]=useState(""),[permission,setPermission]=useState("default"),[busy,setBusy]=useState(false);
  const audio=useRef<AudioContext|null>(null),timer=useRef<ReturnType<typeof setInterval>|null>(null),stopTimer=useRef<ReturnType<typeof setTimeout>|null>(null),seen=useRef(new Set<string>());
  const silence=useCallback(()=>{if(timer.current)clearInterval(timer.current);if(stopTimer.current)clearTimeout(stopTimer.current);timer.current=null;stopTimer.current=null;try{navigator.vibrate?.(0);}catch{}setRinging([]);},[]);
  const pulse=useCallback(()=>{
    const context=audio.current;
    if(context?.state==="running")for(let i=0;i<3;i++){const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type="sine";oscillator.frequency.value=i===1?880:660;const start=context.currentTime+i*.28;gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.22,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+.22);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+.24);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};}
    try{navigator.vibrate?.([300,150,300,150,500]);}catch{}
  },[]);
  const showNotice=useCallback(async(title:string,tag:string)=>{
    if(!("Notification" in window)||Notification.permission!=="granted"||!("serviceWorker" in navigator))return;
    try{const registration=await navigator.serviceWorker.getRegistration();if(registration?.active)await registration.showNotification(title,{body:"Abra Cuidados para ver o lembrete do seu pet.",icon:"/icon-192.png",tag,renotify:true,vibrate:[300,150,300],data:{url:"/?cuidados=1"}} as NotificationOptions);}catch{setMessage("O aviso do navegador não pôde ser exibido. O teste de som continua disponível com a tela aberta.");}
  },[]);
  async function enable(){
    if(busy)return;setBusy(true);setMessage("");
    // Both calls originate from the tap; no automatic permission prompts on page load.
    const permissionRequest="Notification" in window&&Notification.permission==="default"?Notification.requestPermission().catch(()=>"denied"):Promise.resolve("Notification" in window?Notification.permission:"unsupported");
    try{const Audio=window.AudioContext||(window as BrowserWindow).webkitAudioContext;if(Audio){if(!audio.current||audio.current.state==="closed")audio.current=new Audio();await audio.current.resume();}
      const result=await permissionRequest;setPermission(result);setEnabled(true);pulse();await showNotice("Teste dos lembretes dos pets","pet-alarm-test");
      setMessage(audio.current?.state==="running"?"Teste reproduzido. Confira se ouviu o som e sentiu a vibração. Aumente o volume se necessário.":"O navegador não liberou o som. Confira as permissões e use o calendário para avisos com o app fechado.");
    }catch{setMessage("Não foi possível liberar o alerta. Confira as permissões do navegador e tente novamente.");}finally{setBusy(false);}
  }
  useEffect(()=>{if("Notification" in window)setPermission(Notification.permission);return()=>{if(timer.current)clearInterval(timer.current);if(stopTimer.current)clearTimeout(stopTimer.current);void audio.current?.close().catch(()=>{});};},[]);
  useEffect(()=>{
    if(!enabled||!now)return;
    const due=items.filter(c=>c.kind==="REMINDER"&&c.active&&c.nextAt&&Date.parse(c.nextAt)<=now&&!seen.current.has(c.id+":"+c.nextAt));
    if(!due.length)return;for(const item of due)seen.current.add(item.id+":"+item.nextAt);
    silence();setRinging(due.map(c=>c.id));pulse();timer.current=setInterval(pulse,3000);stopTimer.current=setTimeout(silence,20000);
    const title=due.length===1?reminderNames[due[0].title]+" · "+due[0].petName:due.length+" cuidados aguardando você";void showNotice(title,"pet-care-due");
  },[items,now,enabled,pulse,silence,showNotice]);
  useEffect(()=>{if(ringing.length&&!items.some(c=>ringing.includes(c.id)&&c.active&&c.nextAt&&Date.parse(c.nextAt)<=now))silence();},[items,ringing,now,silence]);
  return {enabled,ringing,message,permission,busy,enable,silence,disable:()=>{silence();setEnabled(false);}};
}
export function ReminderAlertSettings({alarm,pausedOnly}:{alarm:ReturnType<typeof useReminderAlarm>;pausedOnly:boolean}){
  return <section className="alarm-settings"><div className="alarm-heading"><span className="care-action-icon orange"><BellRing/></span><div><h3>Som e vibração no celular</h3><p>{alarm.enabled?"Teste ativado nesta abertura do app":"Toque abaixo para liberar os avisos"}</p></div></div>
    <p>Ative os lembretes desejados e mantenha o aplicativo aberto. Ao reabrir, toque em ativar novamente. Som e vibração dependem do navegador, do volume e das configurações do celular.</p>
    <div className="alarm-actions"><Button className="action-button" onClick={alarm.enable} disabled={alarm.busy}><Volume2 size={18}/>{alarm.busy?"Ativando…":alarm.enabled?"Testar novamente":"Ativar e testar som"}</Button>{alarm.enabled&&<Button variant="outline" onClick={alarm.disable}><VolumeX size={17}/> Desativar som</Button>}</div>
    {alarm.message&&<p className="alarm-status" role="status">{alarm.message}</p>}{alarm.permission==="denied"&&<p className="alarm-warning">As notificações estão bloqueadas. Libere-as nas configurações deste site no navegador.</p>}{alarm.permission==="unsupported"&&<p className="alarm-warning">Este navegador não oferece notificações para o app. Use o teste de som e a opção do calendário.</p>}
    {pausedOnly&&<p className="alarm-warning"><Bell size={17}/> Todos os seus lembretes estão pausados. Ligue a chave ao lado de cada cuidado para ativá-lo.</p>}
    <div className="calendar-help"><CalendarPlus size={20}/><p><strong>Quer avisos com o app fechado?</strong> Use “Adicionar ao calendário” em cada lembrete. Abra o arquivo baixado, importe os avisos e confira as notificações no calendário do celular. O download sozinho não agenda alertas. Notificações automáticas do próprio app em segundo plano ainda não estão disponíveis.</p></div>
  </section>;
}
export function ReminderCalendarButton({item}:{item:Care}){
  const [open,setOpen]=useState(false),[error,setError]=useState(""),[downloaded,setDownloaded]=useState(false);
  function download(){try{setError("");const file=new Blob([reminderCalendar(item)],{type:"text/calendar;charset=utf-8"});const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download="lembrete-pet-"+item.id.slice(0,8)+".ics";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);setDownloaded(true);}catch(e){setError(e instanceof Error?e.message:"Não foi possível preparar o arquivo.");}}
  return <><button className="calendar-reminder" disabled={!item.active} onClick={()=>{setOpen(true);setDownloaded(false);setError("");}}><CalendarPlus size={14}/> Adicionar ao calendário</button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="app-dialog" showCloseButton={false}><CloseButton/><DialogHeader><p className="eyebrow">AVISOS NO CELULAR</p><DialogTitle>{reminderNames[item.title]} · {item.petName}</DialogTitle><DialogDescription>Uma cópia dos próximos 30 dias de avisos, a partir do primeiro horário futuro, para importar no seu calendário.</DialogDescription></DialogHeader><ol className="calendar-steps"><li>Baixe o arquivo e abra-o no aplicativo de calendário do celular. Se ele não oferecer importação, adicione o evento manualmente no calendário.</li><li>Confirme a importação e confira os horários e alertas. Ative som e vibração nas configurações do calendário.</li><li>Ao pausar ou mudar o lembrete aqui, remova ou ajuste também os eventos no calendário. Eles não se atualizam automaticamente.</li></ol><p className="field-hint">A cópia cobre 30 dias; depois, exporte novamente. Evite importar o mesmo arquivo várias vezes.</p>{error&&<ErrorText>{error}</ErrorText>}{downloaded&&<p className="alarm-status" role="status">Arquivo preparado. Agora abra o download e confirme os eventos no calendário para concluir.</p>}<Button className="action-button full-width" onClick={download}><CalendarPlus size={18}/>{downloaded?"Baixar novamente":"Baixar avisos para o calendário"}</Button></DialogContent></Dialog></>;
}
