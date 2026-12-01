"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PawPrint, Heart, CalendarDays, HandHeart, Plus, ArrowUpRight, Dog, Cat, Droplets, Syringe, Weight, Clock3, ShieldCheck, Check, Copy, Smartphone, Camera, LoaderCircle, ChevronRight, Bell, Leaf, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { catalog, type CatalogPet, type AppData, type Care, type Guardian, type Organization } from "@/lib/catalog";
import { instagramUrl } from "@/lib/organization";
import { GuardianCard, GuardianForm, OrganizationForm, PetTagPanel } from "./owner-settings";
import { HealthDashboard } from "./health-dashboard";
import { ReminderAlertSettings,ReminderCalendarButton,useReminderAlarm } from "./reminder-alerts";
import { reminderNames, speciesNames, dateLabel, kg, ageLabel, request, jsonRequest, ErrorText, CareIcon, PetPhoto, CloseButton, NoPets, PetForm, CareForm, type CareKind } from "./pet-ui";
const emptyData: AppData = { catalog: [], isAdmin: false, pets: [], care: [], interests: [], guardian: null, organization: null };
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function AdoteApp({ displayName, accountEmail, startPet = false }: { displayName: string; accountEmail: string; startPet?: boolean }) {
  const [tab, setTab] = useState("pets");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const pendingPet = useRef(startPet);
  const [filter, setFilter] = useState("ALL");
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [petForm, setPetForm] = useState(false);
  const [guardianForm, setGuardianForm] = useState<{afterPet:boolean}|null>(null);
  const [organizationForm, setOrganizationForm] = useState(false);
  const [healthFocus, setHealthFocus] = useState<{id?:string;tab:string}>({tab:"weight"});
  const [careForm, setCareForm] = useState<{ kind: CareKind; petId?: string } | null>(null);
  const [demo, setDemo] = useState<CatalogPet | null>(null);
  const [petId, setPetId] = useState<string | null>(null);
  const [interestBusy, setInterestBusy] = useState(false);
  const [patchBusy, setPatchBusy] = useState<string | null>(null);
  const [removeReminder, setRemoveReminder] = useState<Care | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [installOpen, setInstallOpen] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [now, setNow] = useState(0);
  const alarm=useReminderAlarm(data.care,now);
  const latest = useRef({ data, loading, loadError }); latest.current = { data, loading, loadError };
  const announced = useRef(new Set<string>());
  const selectedPet = data.pets.find(p => p.id === petId) || null;
  const reminders = data.care.filter(c => c.kind === "REMINDER").sort((a, b) => Number(b.active) - Number(a.active) || (a.nextAt || "").localeCompare(b.nextAt || ""));
  const due = reminders.filter(c => c.active && c.nextAt && Date.parse(c.nextAt) <= now);
  const organization = data.organization;
  const organizationLink = !loading && !loadError && organization?.name && organization.instagram ? instagramUrl(organization.instagram) : "";
  const visiblePets = data.catalog.filter(p => filter === "ALL" || p.species === filter || (filter === "SAVED" && data.interests.some(i => i.petId === p.id)));
  const refresh = useCallback(async () => { const next = await request<AppData>("/api/data"); setData(next); setLoadError(""); return next; }, []);
  const initialLoad = useCallback(async () => { setLoading(true); try { const next = await refresh(); if (pendingPet.current) { pendingPet.current = false; window.history.replaceState(null, "", "/"); if (!next.pets.length) setPetForm(true); } } catch (e) { setLoadError(e instanceof Error ? e.message : "Não foi possível carregar seus pets."); } finally { setLoading(false); } }, [refresh]);
  useEffect(() => { void initialLoad(); }, [initialLoad]);
  useEffect(()=>{if(organization)document.title=(organization.name||"Meus pets")+" · Cuidados e adoção";},[organization]);
  useEffect(() => {
    const tick = () => setNow(Date.now()); tick(); const timer = setInterval(tick, 1000);
    if(new URLSearchParams(window.location.search).get("cuidados")==="1"){setTab("care");window.history.replaceState(null,"","/");}
    const install = (e: Event) => { e.preventDefault(); setInstallEvent(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", install);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => { clearInterval(timer); window.removeEventListener("beforeinstallprompt", install); };
  }, []);
  useEffect(() => {
    for (const item of data.care) {
      if (item.kind !== "REMINDER" || !item.active || !item.nextAt || Date.parse(item.nextAt) > now) continue;
      const key = item.id + ":" + item.nextAt;
      if (!announced.current.has(key)) { announced.current.add(key); toast(reminderNames[item.title] + " · " + item.petName, { description: "Veja o lembrete na aba Cuidados.", duration: 8000 }); }
    }
  }, [now, data]);
  useEffect(() => {
    type Tool = { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }; execute(input: unknown): unknown };
    const context = (document as Document & { modelContext?: { registerTool(tool: Tool, options: { signal: AbortSignal }): void | Promise<void> } }).modelContext;
    if (!context?.registerTool) return; const lifecycle = new AbortController();
    const validate = (input: unknown) => { if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length) throw new Error("Este comando recebe um objeto vazio."); };
    const tools: Tool[] = [
      { name: "list_my_pets", title: "Listar meus pets", description: "Lê os pets já carregados da conta atual. Não consulta a vitrine de demonstração.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, untrustedContentHint: true }, execute(input) { validate(input); if (latest.current.loading || latest.current.loadError) throw new Error("Os pets ainda não estão disponíveis. Use Tentar novamente na interface."); return { pets: latest.current.data.pets.map(p => ({ id: p.id, name: p.name, species: p.species, weightGrams: p.weightGrams })) }; } },
      { name: "start_pet_registration", title: "Abrir cadastro de pet", description: "Abre o formulário visível para cadastrar um pet. Não salva o cadastro.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: false, untrustedContentHint: false }, execute(input) { validate(input); if(latest.current.loading||latest.current.loadError) throw new Error("Aguarde o carregamento dos cadastros."); setTab("pets"); const hasGuardian=!!latest.current.data.guardian; if(hasGuardian)setPetForm(true);else setGuardianForm({afterPet:true}); return { form: hasGuardian?"pet_registration":"guardian_registration", status: "opened", saved: false }; } },
    ];
    for (const tool of tools) { try { void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() => {}); } catch {} }
    return () => lifecycle.abort();
  }, []);
  async function saved(kind: "pet" | "care") {
    if (kind === "pet") { setPetForm(false); setTab("pets"); } else setCareForm(null);
    toast.success(kind === "pet" ? "Seu pet ganhou um cantinho por aqui!" : "Cuidado salvo!");
    try { await refresh(); } catch { setLoadError("O cadastro foi salvo. Toque em tentar novamente para atualizar a lista."); }
  }
  async function simulateInterest() {
    if (!demo) return; setInterestBusy(true);
    try { await request("/api/interests", jsonRequest({ petId: demo.id })); toast.success("Interesse de teste salvo", { description: "Nenhuma solicitação foi enviada ao projeto." }); try { await refresh(); } catch { setLoadError("Seu interesse foi salvo. Atualize para carregar a lista."); } } catch (e) { toast.error(e instanceof Error ? e.message : "Tente novamente."); } finally { setInterestBusy(false); }
  }
  async function updateReminder(id: string, change: { active: boolean } | { completed: true }) {
    setPatchBusy(id); try { await request("/api/care", jsonRequest({ id, ...change }, "PATCH")); await refresh(); toast.success("completed" in change ? "Feito! Próximo horário salvo." : change.active ? "Lembrete ativado. Libere o som no botão de teste." : "Pausado no app. Se exportou, remova também no calendário."); } catch (e) { toast.error(e instanceof Error ? e.message : "Tente novamente."); } finally { setPatchBusy(null); }
  }
  async function deleteReminder() {
    if (!removeReminder || removeBusy) return;
    const id = removeReminder.id; setRemoveBusy(true); setRemoveError("");
    try {
      await request("/api/care", jsonRequest({ id }, "DELETE"));
      // Update immediately so its active sound stops even if a later refresh fails.
      setData(current => ({ ...current, care: current.care.filter(item => item.id !== id) }));
      setRemoveReminder(null);
      toast.success("Lembrete excluído", { description: "Se adicionou ao calendário, remova também os avisos por lá." });
      try { await refresh(); } catch { setLoadError("O lembrete foi excluído. Toque em tentar novamente para atualizar a lista."); }
    } catch (error) { setRemoveError(error instanceof Error ? error.message : "Não foi possível excluir. Tente novamente."); }
    finally { setRemoveBusy(false); }
  }
  function startPetRegistration() {
    if (loading || loadError) { toast.error("Carregue os seus cadastros antes de continuar."); return; }
    if (!data.guardian) setGuardianForm({afterPet:true}); else setPetForm(true);
  }
  function openCare(kind: CareKind, forPet?: string) { setPetId(null); if (!data.pets.length) startPetRegistration(); else setCareForm({ kind, petId: forPet }); }
  function openPet(id: string) { setPetId(id); }
  function showHealth(id:string, healthTab:string) { setPetId(null);setHealthFocus({id,tab:healthTab});setTab("care");window.scrollTo({top:0,behavior:"smooth"}); }
  async function guardianSaved(value:Guardian) {
    const continueToPet=guardianForm?.afterPet;
    setData(current=>({...current,guardian:value}));setGuardianForm(null);if(continueToPet)setPetForm(true);toast.success("Cadastro do dono salvo");
    try{await refresh();}catch{setLoadError("Cadastro salvo. Tente novamente para atualizar os dados.");}
  }
  async function organizationSaved(value:Organization) {
    setData(current=>({...current,organization:value}));setOrganizationForm(false);toast.success(value.name?"ONG atualizada":"ONG removida");
    try{await refresh();}catch{setLoadError("Alteração salva. Tente novamente para atualizar os dados.");}
  }
  async function logout() { setLogoutBusy(true); try { await request("/api/auth/logout", { method: "POST" }); window.location.replace("/"); } catch (e) { toast.error(e instanceof Error ? e.message : "Tente novamente."); setLogoutBusy(false); } }
  async function install() { if (installEvent) { try { await installEvent.prompt(); await installEvent.userChoice; setInstallEvent(null); } catch { setInstallOpen(true); } } else setInstallOpen(true); }

  return <div className="app-shell">
    {alarm.ringing.length>0&&<div className="ringing-banner" role="alert"><Bell className="ringing-icon"/><div><strong>É hora de cuidar dos pets!</strong><button onClick={()=>setTab("care")}>Ver cuidados pendentes</button></div><Button variant="outline" onClick={alarm.silence}>Silenciar</Button></div>}
    <a href="#main" className="skip-link">Pular para o conteúdo</a>
    <header className="brand-header"><span className="brand-symbol"><PawPrint aria-hidden="true" /></span><div><strong>{organization?.name || "Meus pets"}</strong><span>GENTE QUE CUIDA. AMOR QUE FICA.</span></div><button className="test-pill" onClick={() => setTab("project")}>Versão de teste <ArrowUpRight size={14} /></button><button className="header-install" onClick={install} aria-label="Adicionar o app à tela inicial"><Smartphone size={22} /></button></header>
    <Tabs value={tab} onValueChange={value => { setTab(value); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="app-tabs">
      <main id="main" className="main-content">
        <TabsContent value="adopt" className="tab-panel">
          <div className="intro-row"><div><p className="eyebrow"><span className="tiny-dot" /> TODO AMOR COMEÇA COM UM ENCONTRO</p><h1>Um amigo muda tudo<span>.</span></h1><p className="intro">Abra espaço para uma nova história. <Heart size={17} className="inline-heart" /></p></div><span className="intro-paw" aria-hidden="true"><PawPrint /></span></div>
          <div className="catalog-toolbar"><div className="filter-group" aria-label="Filtrar animais">{[{ id: "ALL", label: "Todos", icon: <PawPrint /> }, { id: "CAO", label: "Cães", icon: <Dog /> }, { id: "GATO", label: "Gatos", icon: <Cat /> }, { id: "SAVED", label: "Meus interesses", icon: <Heart /> }].map(f => <Button key={f.id} variant="ghost" className={"filter-chip " + (filter === f.id ? "selected" : "")} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}>{f.icon}{f.label}</Button>)}</div><span className="results-count">{visiblePets.length} {visiblePets.length === 1 ? "perfil" : "perfis"}</span></div>
          <div className="demo-note"><span className="demo-dot" /><p><strong>Vitrine demonstrativa.</strong> Os animais abaixo são exemplos. Para adoções reais, fale com o projeto.</p></div>
          {loading ? <div className="pet-grid"><Skeleton className="card-skeleton" /><Skeleton className="card-skeleton" /></div> : loadError ? <ErrorText>{loadError}<Button variant="outline" onClick={initialLoad}>Tentar novamente</Button></ErrorText> : <div className="pet-grid">{visiblePets.map((pet, i) => <button className="pet-card" key={pet.id} onClick={() => setDemo(pet)} aria-label={"Conhecer " + pet.name + ", perfil de demonstração"}>
            <div className="pet-card-image"><img src={pet.image} alt={(pet.species === "GATO" ? "Gato" : "Cachorro") + " do perfil ilustrativo " + pet.name} style={{ objectPosition: pet.position }} loading={i < 2 ? "eager" : "lazy"} /><span className="photo-badge">Perfil de exemplo</span><span className={"heart-circle " + (data.interests.some(v => v.petId === pet.id) ? "hearted" : "")}><Heart size={20} /></span></div>
            <div className="pet-card-body"><div className="pet-card-name"><h2>{pet.name}</h2><span className="sex-symbol">{pet.sex === "Fêmea" ? "♀" : pet.sex === "Macho" ? "♂" : ""}</span></div><p>{pet.breed}</p><p>{pet.age} <span>·</span> {pet.size.replace("Porte ", "")}</p><div className="pet-card-footer"><span>Conhecer {pet.name}</span><ArrowUpRight size={19} /></div></div>
          </button>)}</div>}
          {filter!=="SAVED"&&!loading&&!loadError&&!visiblePets.length&&<p className="admin-empty">Nenhum perfil nesta seleção. Os exemplos são adicionados pelo administrador.</p>}
          {filter === "SAVED" && !loading && !loadError && !visiblePets.length && <Empty className="compact-empty"><EmptyHeader><EmptyMedia variant="icon"><Heart /></EmptyMedia><EmptyTitle>Seu próximo encontro</EmptyTitle><EmptyDescription>Abra um perfil e simule seu interesse para guardá-lo aqui.</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" className="action-button" onClick={() => setFilter("ALL")}>Explorar os perfis</Button></EmptyContent></Empty>}
          <button className="mission-banner" onClick={() => setTab("project")}><span className="mission-icon"><HandHeart /></span><span><strong>Adotar é mudar duas vidas.</strong><small>{organization?.name ? "Conheça "+organization.name : "Conheça o projeto"}</small></span><ArrowUpRight /></button>
          <p className="quiet-caption">Um encontro pode ser o começo de uma família. <PawPrint size={14} /></p>
        </TabsContent>

        <TabsContent value="pets" className="tab-panel">
          <div className="section-heading"><div><p className="eyebrow">MEU CANTINHO</p><h1>Meus pets<span>.</span></h1><p className="intro">Toda a sua família, pertinho de você.</p></div><Button className="action-button add-pet-button" onClick={startPetRegistration}><Plus /> Cadastrar pet</Button></div>
          <div className="account-strip"><div><small>CONTA DO APLICATIVO</small><strong>{accountEmail}</strong></div><Button variant="ghost" disabled={logoutBusy} onClick={logout}><LogOut size={16}/>{logoutBusy?"Saindo…":"Sair"}</Button></div>
          {data.isAdmin&&<a className="admin-access" href="/administrador"><ShieldCheck size={20}/> Abrir painel do administrador <ChevronRight size={18}/></a>}
          <div className="private-note"><ShieldCheck size={17} /><span>Área privada de {displayName.split(" ")[0]}. Seus pets não aparecem na adoção. O administrador pode consultar os cadastros.</span></div>
          {!loading && !loadError && <GuardianCard guardian={data.guardian} onEdit={()=>setGuardianForm({afterPet:false})}/>}
          {loading ? <div className="pet-grid"><Skeleton className="card-skeleton" /><Skeleton className="card-skeleton" /></div> : loadError ? <ErrorText>{loadError}<Button variant="outline" onClick={initialLoad}>Tentar novamente</Button></ErrorText> : data.pets.length ? <div className="pet-grid own-pets">{data.pets.map(pet => <button className="pet-card" key={pet.id} onClick={() => openPet(pet.id)}><div className="pet-card-image own-photo"><PetPhoto pet={pet} /><span className="photo-badge"><ShieldCheck size={13} /> Meu pet</span></div><div className="pet-card-body"><div className="pet-card-name"><h2>{pet.name}</h2><ChevronRight size={22} /></div><p>{speciesNames[pet.species]} · {ageLabel(pet.ageMonths)}</p><div className="pet-card-footer"><span>{pet.weightGrams ? kg(pet.weightGrams) : "Ver cuidados"}</span><PawPrint size={18} /></div></div></button>)}</div> : <NoPets onAdd={startPetRegistration} />}
          {!loading && !loadError && data.pets.length > 0 && <button className="soft-banner" onClick={() => setTab("care")}><CalendarDays /><span><strong>Pequenos cuidados, todos os dias</strong><small>Organize água, comida, vacinas e pesagens.</small></span><ChevronRight /></button>}
        </TabsContent>

        <TabsContent value="care" className="tab-panel">
          <div className="section-heading"><div><p className="eyebrow">BEM-ESTAR TODO DIA</p><h1>Cuidar é amar<span>.</span></h1><p className="intro">Uma rotina leve para uma vida mais feliz.</p></div></div>
          {loading ? <div className="loading-rows"><Skeleton /><Skeleton /><Skeleton /></div> : loadError ? <ErrorText>{loadError}<Button variant="outline" onClick={initialLoad}>Tentar novamente</Button></ErrorText> : !data.pets.length ? <NoPets onAdd={startPetRegistration} /> : <>
            <div className="care-actions"><button onClick={() => openCare("REMINDER")}><span className="care-action-icon orange"><Bell /></span><strong>Lembrete</strong><Plus size={17} /></button><button onClick={() => openCare("WEIGHT")}><span className="care-action-icon green"><Weight /></span><strong>Peso</strong><Plus size={17} /></button><button onClick={() => openCare("VACCINE")}><span className="care-action-icon lilac"><Syringe /></span><strong>Vacina</strong><Plus size={17} /></button></div>
            <HealthDashboard key={(healthFocus.id||"all")+healthFocus.tab} pets={data.pets} care={data.care} initialPetId={healthFocus.id} initialTab={healthFocus.tab} onAdd={openCare}/>
            <div className="care-columns reminder-section"><section><div className="list-heading"><h2>Seus lembretes</h2><span className="count-badge">{reminders.filter(c => c.active).length} ativos</span></div><ReminderAlertSettings alarm={alarm} pausedOnly={reminders.length>0&&!reminders.some(c=>c.active)}/>
              {!reminders.length ? <Empty className="compact-empty"><EmptyHeader><EmptyMedia variant="icon"><Droplets /></EmptyMedia><EmptyTitle>Vamos criar uma rotina?</EmptyTitle><EmptyDescription>Um lembrete ajuda a lembrar da água fresquinha e da hora da comida.</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" className="action-button" onClick={() => openCare("REMINDER")}><Plus /> Criar lembrete</Button></EmptyContent></Empty> : <div className="care-list">{reminders.map(item => { const isDue = !!item.active && !!item.nextAt && Date.parse(item.nextAt) <= now; return <article className={"reminder-card " + (!item.active ? "paused " : "") + (isDue ? "is-due" : "")} key={item.id}><span className={"care-action-icon " + (item.title === "AGUA" ? "blue" : "orange")}><CareIcon title={item.title} /></span><div className="reminder-copy"><strong>{reminderNames[item.title]}</strong><span>{item.petName} · a cada {item.frequency} h</span><small>{!item.active ? "Pausado · não vai avisar" : isDue ? "É hora de cuidar ♥" : item.nextAt ? dateLabel(item.nextAt) : ""}</small>{isDue && <Button className="done-button" size="sm" disabled={removeBusy || patchBusy === item.id} onClick={() => updateReminder(item.id, { completed: true })}><Check size={15} /> Feito</Button>}<ReminderCalendarButton item={item}/><Button variant="ghost" className="delete-reminder" size="sm" disabled={removeBusy||patchBusy===item.id} aria-label={"Excluir lembrete de "+reminderNames[item.title]+" de "+item.petName} onClick={()=>{setRemoveReminder(item);setRemoveError("");}}><Trash2 size={16}/> Excluir lembrete</Button></div><Switch aria-label={(item.active ? "Pausar" : "Ativar") + " " + reminderNames[item.title] + " de " + item.petName} checked={!!item.active} disabled={removeBusy || patchBusy === item.id} onCheckedChange={active => updateReminder(item.id, { active })} /></article>; })}</div>}
            </section></div>
          </>}
        </TabsContent>

        <TabsContent value="project" className="tab-panel project-panel">
          <div className="section-heading"><div><p className="eyebrow">ONG ASSOCIADA</p><h1>{organization?.name || "Seu projeto"}<span>.</span></h1><p className="intro">Conheça a organização associada ao aplicativo.</p></div>{data.isAdmin&&<Button className="action-button" disabled={loading||!!loadError} onClick={()=>setOrganizationForm(true)}><HandHeart/>{organization?.name?"Editar ONG":"Adicionar ONG"}</Button>}</div>
          {loading ? <Skeleton className="card-skeleton"/> : loadError ? <ErrorText>{loadError}<Button variant="outline" onClick={initialLoad}>Tentar novamente</Button></ErrorText> : organization?.name ? <>
            <div className="project-feature"><div><span className="project-symbol"><HandHeart/></span><h2>{organization.name}</h2>{organization.description&&<p className="organization-description">{organization.description}</p>}{organizationLink&&<Button className="instagram-button action-button" asChild><a href={organizationLink} target="_blank" rel="noopener noreferrer"><Camera/> @{organization.instagram} <ArrowUpRight/></a></Button>}</div><img src="/pets/caramel-dog.jpg" alt="Cachorro em uma foto ilustrativa"/></div>
            {organization.contact&&<div className="organization-contact"><strong>Contato da ONG</strong><p>{organization.contact}</p></div>}
          </> : <Empty className="empty-state"><EmptyHeader><EmptyMedia variant="icon"><HandHeart/></EmptyMedia><EmptyTitle>Nenhuma ONG associada</EmptyTitle><EmptyDescription>O administrador pode associar uma organização ao aplicativo.</EmptyDescription></EmptyHeader>{data.isAdmin&&<EmptyContent><Button className="action-button" onClick={()=>setOrganizationForm(true)}><Plus/> Adicionar ONG</Button></EmptyContent>}</Empty>}
          <button className="soft-banner" onClick={install}><Smartphone/><span><strong>Sempre à mão no seu celular</strong><small>Veja como adicionar à tela inicial.</small></span><ChevronRight/></button>
          <div className="project-disclaimer"><strong>Sobre esta versão</strong><p>A vitrine usa fotos ilustrativas e dados fictícios, sem integração automática com a ONG. Interesses de teste ficam na sua conta e não enviam mensagens. Pets e cuidados são salvos no seu perfil. Você escolhe quais fichas de identificação ficam acessíveis pela tag.</p><details><summary>Créditos das fotografias</summary><ul>{catalog.map(p=><li key={p.id}>{p.name}: <a href={p.source} target="_blank" rel="noopener noreferrer">{p.credit}, Unsplash <ArrowUpRight size={12}/></a></li>)}</ul></details></div>
        </TabsContent>
      </main>
      <TabsList className="bottom-nav" aria-label="Navegação principal"><TabsTrigger value="adopt"><Heart /><span>Adotar</span></TabsTrigger><TabsTrigger value="pets"><PawPrint /><span>Meus pets</span></TabsTrigger><TabsTrigger value="care"><span className="nav-icon"><CalendarDays />{due.length > 0 && <span className="nav-dot" />}</span><span>Cuidados</span></TabsTrigger><TabsTrigger value="project"><HandHeart /><span>Projeto</span></TabsTrigger></TabsList>
    </Tabs>

    <AlertDialog open={!!removeReminder} onOpenChange={open=>{if(!open&&!removeBusy){setRemoveReminder(null);setRemoveError("");}}}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir este lembrete?</AlertDialogTitle><AlertDialogDescription>
        {removeReminder && <><strong>{reminderNames[removeReminder.title]} · {removeReminder.petName}</strong><br/></>}
        Este lembrete será removido da sua conta e deixará de avisar no aplicativo. Se você adicionou os avisos ao calendário do celular, exclua-os também no calendário.
      </AlertDialogDescription></AlertDialogHeader>{removeError&&<ErrorText>{removeError}</ErrorText>}<AlertDialogFooter><AlertDialogCancel disabled={removeBusy}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={removeBusy} variant="destructive" onClick={event=>{event.preventDefault();void deleteReminder();}}>{removeBusy?<><LoaderCircle className="spin"/> Excluindo…</>:"Excluir lembrete"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>

    <Dialog open={petForm} onOpenChange={setPetForm}><DialogContent className="app-dialog" showCloseButton={false}><CloseButton /><DialogHeader><p className="eyebrow">UM NOVO COMPANHEIRO</p><DialogTitle>Vamos conhecer seu pet?</DialogTitle><DialogDescription>Preencha o básico. A história vocês escrevem juntos.</DialogDescription></DialogHeader><p className="pet-owner-association">Dono associado: <strong>{data.guardian?.name}</strong></p><PetForm onSaved={() => saved("pet")} /></DialogContent></Dialog>
    <Dialog open={!!careForm} onOpenChange={open => { if (!open) setCareForm(null); }}><DialogContent className="app-dialog" showCloseButton={false}><CloseButton /><DialogHeader><p className="eyebrow">PEQUENOS GESTOS, MUITO AMOR</p><DialogTitle>Adicionar um cuidado</DialogTitle><DialogDescription>Guarde um registro ou organize um lembrete.</DialogDescription></DialogHeader>{careForm && <CareForm pets={data.pets} initialKind={careForm.kind} petId={careForm.petId} onSaved={() => saved("care")} />}</DialogContent></Dialog>
    <Sheet open={!!demo} onOpenChange={open => { if (!open) setDemo(null); }}><SheetContent side="bottom" className="pet-sheet" showCloseButton={false}>{demo && <><CloseButton sheet /><div className="sheet-photo"><img src={demo.image} alt={"Foto ilustrativa de " + demo.name} style={{ objectPosition: demo.position }} /><span className="photo-badge">Perfil de demonstração</span></div><div className="sheet-body"><SheetHeader className="sheet-heading"><p className="eyebrow">{demo.personality}</p><SheetTitle>{demo.name} <span className="sex-symbol">{demo.sex === "Fêmea" ? "♀" : demo.sex === "Macho" ? "♂" : ""}</span></SheetTitle><SheetDescription>{demo.breed} · {demo.age} · {demo.sex} · {demo.size}</SheetDescription></SheetHeader><p className="story-copy">{demo.description}</p><div className="simulation-note"><Heart size={20} /><span>Este é um teste do fluxo de adoção. Nenhuma solicitação será enviada ao projeto.</span></div><Button className="action-button full-width" disabled={interestBusy || loading || data.interests.some(v => v.petId === demo.id)} onClick={simulateInterest}>{interestBusy ? <LoaderCircle className="spin" /> : data.interests.some(v => v.petId === demo.id) ? <Check /> : <Heart />}{interestBusy ? "Salvando…" : data.interests.some(v => v.petId === demo.id) ? "Interesse de teste salvo" : "Simular interesse"}</Button>{organizationLink && <a className="text-link centered" href={organizationLink} target="_blank" rel="noopener noreferrer">Ver {organization?.name} no Instagram <ArrowUpRight size={16}/></a>}</div></>}</SheetContent></Sheet>
    <Sheet open={!!selectedPet} onOpenChange={open=>{if(!open)setPetId(null);}}><SheetContent side="bottom" className="pet-sheet my-pet-sheet" showCloseButton={false}>{selectedPet&&<><CloseButton sheet/><div className="my-pet-header"><PetPhoto pet={selectedPet}/><SheetHeader className="sheet-heading"><p className="eyebrow">MEU COMPANHEIRO</p><SheetTitle>{selectedPet.name}</SheetTitle><SheetDescription>{speciesNames[selectedPet.species]} · {selectedPet.breed}</SheetDescription></SheetHeader></div><div className="sheet-body"><div className="pet-stats"><div><span>Idade</span><strong>{ageLabel(selectedPet.ageMonths)}</strong></div><div><span>Peso atual</span><strong>{kg(selectedPet.weightGrams)}</strong></div></div><div className="pet-health-links"><button onClick={()=>showHealth(selectedPet.id,"weight")}><Weight/><span>Gráfico de peso</span><ChevronRight size={16}/></button><button onClick={()=>showHealth(selectedPet.id,"vaccines")}><Syringe/><span>Carteira de vacinas</span><ChevronRight size={16}/></button></div><Button className="action-button full-width" onClick={()=>openCare("WEIGHT",selectedPet.id)}><Plus/> Adicionar cuidado</Button><PetTagPanel key={selectedPet.id} pet={selectedPet} guardian={data.guardian} onEditGuardian={()=>{setPetId(null);setGuardianForm({afterPet:false});}} onChanged={(id,enabled)=>setData(current=>({...current,pets:current.pets.map(p=>p.id===id?{...p,tagEnabled:enabled}:p)}))}/></div></>}</SheetContent></Sheet>
    <Dialog open={!!guardianForm} onOpenChange={open=>{if(!open)setGuardianForm(null);}}><DialogContent className="app-dialog" showCloseButton={false}><CloseButton/><DialogHeader><p className="eyebrow">A FAMÍLIA DO PET</p><DialogTitle>Cadastro do dono</DialogTitle><DialogDescription>{guardianForm?.afterPet?"Primeiro, cadastre o dono. Depois, vamos cadastrar seu pet.":"Mantenha os dados associados aos seus pets atualizados."}</DialogDescription></DialogHeader><GuardianForm guardian={data.guardian} onSaved={guardianSaved}/></DialogContent></Dialog>
    <Dialog open={data.isAdmin&&organizationForm} onOpenChange={setOrganizationForm}><DialogContent className="app-dialog" showCloseButton={false}><CloseButton/><DialogHeader><p className="eyebrow">SEU PROJETO</p><DialogTitle>{organization?.name?"Editar ONG":"Adicionar ONG"}</DialogTitle><DialogDescription>Troque a organização, altere o Instagram ou remova a associação.</DialogDescription></DialogHeader><OrganizationForm organization={organization} onSaved={organizationSaved}/></DialogContent></Dialog>
    <Dialog open={installOpen} onOpenChange={setInstallOpen}><DialogContent className="app-dialog install-dialog" showCloseButton={false}><CloseButton /><DialogHeader><span className="empty-icon install-icon"><Smartphone /></span><DialogTitle>Um atalho para o seu amor</DialogTitle><DialogDescription>Abra este link no navegador do celular e entre com o e-mail e a senha cadastrados no aplicativo.</DialogDescription></DialogHeader><div className="install-steps"><article><strong>No Android · Chrome</strong><p>Toque no menu <b>⋮</b> e em <b>Adicionar à tela inicial</b> ou <b>Instalar aplicativo</b>.</p></article><article><strong>No iPhone · Safari</strong><p>Toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p></article></div><p className="section-description">Os nomes das opções podem variar conforme o navegador. Você também pode usar direto pelo link.</p><DialogClose asChild><Button className="action-button full-width">Entendi <Check size={18} /></Button></DialogClose></DialogContent></Dialog>
    <Toaster position="top-center" theme="light" richColors closeButton />
  </div>;
}
