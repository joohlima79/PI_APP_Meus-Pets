"use client";
import { useEffect, useState, type FormEvent } from "react";
import { UserRound, Phone, Mail, ShieldCheck, Save, LoaderCircle, Pencil, Copy, ExternalLink, ScanLine, Trash2, Building2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { ErrorText, jsonRequest, request } from "./pet-ui";
import type { Guardian, Organization, Pet } from "@/lib/catalog";

export function GuardianCard({ guardian, onEdit }: { guardian:Guardian|null;onEdit:()=>void }) {
  return <section className="guardian-card"><span className="guardian-avatar"><UserRound /></span><div><p>Dono dos pets</p><h2>{guardian?.name || "Complete seu cadastro"}</h2><span>{guardian ? "Dados associados aos seus pets e às tags ativadas." : "Cadastre nome e contato para identificar a família do pet."}</span></div><Button variant="outline" className="guardian-edit" onClick={onEdit}>{guardian?<Pencil size={16}/>:<Plus size={16}/>} {guardian?"Editar":"Cadastrar dono"}</Button></section>;
}

export function GuardianForm({ guardian, onSaved }: { guardian:Guardian|null;onSaved:(value:Guardian)=>Promise<void> }) {
  const [sharePhone,setSharePhone]=useState(guardian?.sharePhone || false);
  const [shareEmail,setShareEmail]=useState(guardian?.shareEmail || false);
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const form=new FormData(e.currentTarget);
    const data:Guardian={name:String(form.get("name")||"").trim(),phone:String(form.get("phone")||"").trim(),email:String(form.get("email")||"").trim(),sharePhone,shareEmail};
    setBusy(true);setError("");try {await request("/api/guardian",jsonRequest(data,"PUT"));await onSaved(data);}catch(err){setError(err instanceof Error?err.message:"Não foi possível salvar.");}finally{setBusy(false);}
  }
  return <form className="app-form" onSubmit={submit}>
    <label className="field">Nome do dono<input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={guardian?.name||""} placeholder="Nome e sobrenome" /></label>
    <label className="field">Telefone com DDD <span className="optional">(opcional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={24} defaultValue={guardian?.phone||""} placeholder="(81) 99999-9999" /></label>
    <label className="field">E-mail de contato <span className="optional">(opcional)</span><input name="email" type="email" autoComplete="email" maxLength={254} defaultValue={guardian?.email||""} placeholder="seuemail@exemplo.com" /></label>
    <p className="field-hint">Este contato é usado na ficha do pet. Alterá-lo não muda o e-mail de entrada na sua conta.</p>
    <div className="sharing-options"><h3><ScanLine size={18}/> O que aparece ao escanear?</h3><p>Nas tags que você ativar, ficam visíveis o pet e o nome do dono. Escolha os contatos que também podem aparecer.</p>
      <label className="setting-switch" htmlFor="share-phone"><span><Phone size={17}/> Mostrar telefone</span><Switch id="share-phone" checked={sharePhone} onCheckedChange={setSharePhone}/></label>
      <label className="setting-switch" htmlFor="share-email"><span><Mail size={17}/> Mostrar e-mail</span><Switch id="share-email" checked={shareEmail} onCheckedChange={setShareEmail}/></label>
    </div>
    {error&&<ErrorText>{error}</ErrorText>}<Button className="action-button full-width" disabled={busy} type="submit">{busy?<LoaderCircle className="spin"/>:<Save/>}{busy?"Salvando…":"Salvar dono"}</Button>
  </form>;
}

export function OrganizationForm({ organization, onSaved }: { organization:Organization|null;onSaved:(value:Organization)=>Promise<void> }) {
  const [replace,setReplace]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [instagram,setInstagram]=useState(organization?.instagram||"");
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const value:Organization={name:String(f.get("name")||"").trim(),description:String(f.get("description")||"").trim(),contact:String(f.get("contact")||"").trim(),instagram:instagram.trim()};setBusy(true);setError("");try{const saved=await request<{organization:Organization}>("/api/organization",jsonRequest(value,"PUT"));await onSaved(saved.organization);}catch(err){setError(err instanceof Error?err.message:"Tente novamente.");}finally{setBusy(false);}}
  async function remove(){setBusy(true);setError("");try{await request("/api/organization",{method:"DELETE"});await onSaved({name:"",description:"",contact:"",instagram:""});}catch(err){setError(err instanceof Error?err.message:"Tente novamente.");}finally{setBusy(false);}}
  return <form className="app-form" onSubmit={submit}>
    {!!organization?.name && !replace && <button type="button" className="replace-organization" onClick={()=>{setReplace(true);setInstagram("");}}><Building2 size={18}/><span>Colocar outra ONG no lugar</span><Pencil size={16}/></button>}
    <div className="form-section" key={replace?"new":"existing"}><label className="field">Nome da ONG<input name="name" required minLength={2} maxLength={100} defaultValue={replace?"":organization?.name||""} placeholder="Nome da organização" /></label>
    <div className="field"><label htmlFor="organization-instagram">Instagram <span className="optional">(opcional)</span></label><div className="instagram-input"><input id="organization-instagram" value={instagram} onChange={e=>setInstagram(e.target.value)} maxLength={200} placeholder="@perfil ou link do Instagram" />{instagram&&<button type="button" onClick={()=>setInstagram("")} aria-label="Remover Instagram"><Trash2 size={18}/></button>}</div><p className="field-hint">Deixe vazio para remover todos os links do Instagram da ONG.</p></div>
    <label className="field">Sobre a ONG <span className="optional">(opcional)</span><textarea name="description" rows={4} maxLength={1200} defaultValue={replace?"":organization?.description||""} placeholder="Conte sobre o trabalho da organização." /></label>
    <label className="field">Contato <span className="optional">(opcional)</span><input name="contact" maxLength={200} defaultValue={replace?"":organization?.contact||""} placeholder="Telefone, e-mail ou orientação de contato" /></label></div>
    {error&&<ErrorText>{error}</ErrorText>}<Button type="submit" className="action-button full-width" disabled={busy}>{busy?<LoaderCircle className="spin"/>:<Save/>}{busy?"Salvando…":"Salvar ONG"}</Button>
    {!!organization?.name&&<AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" className="remove-organization" type="button" disabled={busy}><Trash2 size={16}/> Remover ONG associada</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remover a ONG associada?</AlertDialogTitle><AlertDialogDescription>O nome, a descrição e o Instagram serão retirados do aplicativo para todas as pessoas. Você poderá adicionar outra ONG depois.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={()=>void remove()}>Remover ONG</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}
  </form>;
}

export function PetTagPanel({ pet, guardian, onEditGuardian, onChanged }: { pet:Pet;guardian:Guardian|null;onEditGuardian:()=>void;onChanged:(id:string,enabled:boolean)=>void }) {
  const [url,setUrl]=useState("");const [busy,setBusy]=useState(false);
  useEffect(()=>{setUrl(window.location.origin+"/tag/"+encodeURIComponent(pet.tag));},[pet.tag]);
  async function toggle(enabled:boolean){setBusy(true);try{await request("/api/pets/"+pet.id+"/tag",jsonRequest({enabled},"PATCH"));onChanged(pet.id,enabled);toast.success(enabled?"Ficha da tag ativada":"Ficha da tag desativada");}catch(e){toast.error(e instanceof Error?e.message:"Tente novamente.");}finally{setBusy(false);}}
  async function copy(){try{await navigator.clipboard.writeText(url);toast.success("Link da tag copiado");}catch{toast("Selecione e copie o link abaixo.");}}
  return <section className="tag-box tag-settings"><div><ScanLine size={22}/><strong>Ficha para quem escaneia</strong></div>{guardian?<><div className="tag-owner-preview"><UserRound size={20}/><span><small>Dono de {pet.name}</small><strong>{guardian.name}</strong></span><button onClick={onEditGuardian} aria-label="Editar dados do dono"><Pencil size={18}/></button></div><label className="setting-switch" htmlFor={"activate-tag-"+pet.id}><span>Ativar ficha pública</span><Switch id={"activate-tag-"+pet.id} checked={pet.tagEnabled} disabled={busy} onCheckedChange={toggle}/></label><p>{pet.tagEnabled?"Qualquer pessoa com este link ou a tag pode ver o pet, o nome do dono e os contatos autorizados, sem login.":"Ative para mostrar quem é o dono quando alguém escanear a tag NFC ou o QR Code."}</p>{pet.tagEnabled&&<><div className="tag-contact-flags"><span>Nome do dono</span>{guardian.sharePhone&&<span><Phone size={13}/> Telefone</span>}{guardian.shareEmail&&<span><Mail size={13}/> E-mail</span>}</div><div className="tag-buttons"><Button variant="outline" className="action-button" onClick={copy} disabled={!url}><Copy size={17}/> Copiar link</Button><Button className="action-button" asChild><a href={"/tag/"+encodeURIComponent(pet.tag)} target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/> Ver ficha</a></Button></div><input className="tag-url" value={url} readOnly aria-label="Link público para gravar na tag NFC ou no QR Code" onFocus={e=>e.currentTarget.select()}/><small><ShieldCheck size={14}/> Grave este link na tag NFC ou use-o no QR Code. Você pode desativar a ficha a qualquer momento.</small></>}</>:<><p>Cadastre o dono para associar esta ficha a uma pessoa.</p><Button className="action-button full-width" onClick={onEditGuardian}><UserRound size={18}/> Cadastrar dono</Button></>}</section>;
}
