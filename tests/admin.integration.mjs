import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync,readdirSync,mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const root=process.cwd(),require=createRequire(path.join(root,'package.json')),esbuild=createRequire(require.resolve('drizzle-kit'))('esbuild');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
function prepared(sql,args=[]){return{bind(...values){return prepared(sql,values)},first(){return Promise.resolve(db.prepare(sql).get(...args)||null)},all(){return Promise.resolve({results:db.prepare(sql).all(...args)})},run(){const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}}}}}
const objects=new Map();globalThis.__env={DB:{prepare:prepared,batch(statements){db.exec('BEGIN');try{const result=statements.map(s=>s.run());db.exec('COMMIT');return Promise.resolve(result)}catch(e){db.exec('ROLLBACK');throw e}}},BUCKET:{put:async(key,bytes,meta)=>objects.set(key,{body:bytes,...meta}),get:async key=>objects.get(key)||null,delete:async key=>objects.delete(key)}};
globalThis.__cookie='';globalThis.__legacy=null;
const modules={signup:'app/api/auth/signup/route.ts',login:'app/api/auth/login/route.ts',auth:'lib/auth.ts',admin:'lib/admin.ts',data:'app/api/data/route.ts',overview:'app/api/admin/overview/route.ts',users:'app/api/admin/users/route.ts',pets:'app/api/admin/pets/route.ts',adminPhoto:'app/api/admin/pets/[id]/photo/route.ts',org:'app/api/organization/route.ts',catalog:'app/api/admin/catalog/route.ts',catalogItem:'app/api/admin/catalog/[id]/route.ts',catalogPhoto:'app/api/catalog/[id]/photo/route.ts',interest:'app/api/interests/route.ts',showcase:'lib/showcase.ts',calendar:'lib/reminder-calendar.ts',care:'app/api/care/route.ts'};
const entry=Object.entries(modules).map(([name,file])=>'export * as '+name+' from '+JSON.stringify(path.join(root,file))+';').join('\n');
mkdirSync('.sites-runtime/checks',{recursive:true});const output=path.join(root,'.sites-runtime/checks/admin-bundle.mjs');
await esbuild.build({stdin:{contents:entry,resolveDir:root,loader:'ts'},outfile:output,bundle:true,format:'esm',platform:'node',target:'node22',packages:'external',tsconfig:'tsconfig.json',plugins:[{name:'local-test-platform',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'test'}));b.onResolve({filter:/chatgpt-auth/},()=>({path:'legacy',namespace:'test'}));b.onResolve({filter:/^next\/headers$/},()=>({path:'headers',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},({path:p})=>({loader:'js',contents:p==='env'?'export const env=globalThis.__env;':p==='legacy'?'export async function getChatGPTUser(){return globalThis.__legacy}':'export async function headers(){return new Headers({cookie:globalThis.__cookie})}'}))}}]});
const api=await import(output),password='Somente para o teste 2026!';
function req(url,body,method='GET',headers={}){return new Request('https://app.test'+url,{method,headers:{origin:'https://app.test',cookie:globalThis.__cookie,'cf-connecting-ip':'192.0.2.99',...(body instanceof FormData?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)})})}
async function register(email){globalThis.__cookie='';const r=await api.signup.POST(req('/api/auth/signup',{name:'Pessoa de teste',email,password,confirmation:password,linkPrevious:false},'POST'));assert.equal(r.status,201,await r.clone().text());globalThis.__cookie=r.headers.get('set-cookie').split(';')[0];return globalThis.__cookie;}
const userCookie=await register('user@example.test'),user=db.prepare('SELECT id,owner_key FROM auth_accounts WHERE email=?').get('user@example.test');
assert.equal((await api.overview.GET(req('/api/admin/overview'))).status,403);
assert.equal((await api.users.GET(req('/api/admin/users'))).status,403);
assert.equal((await api.pets.GET(req('/api/admin/pets'))).status,403);
assert.equal((await api.catalog.GET(req('/api/admin/catalog'))).status,403);
assert.equal((await api.catalog.POST(req('/api/admin/catalog',new FormData(),'POST'))).status,403);
assert.equal((await api.catalogItem.PUT(req('/api/admin/catalog/demo-nina',new FormData(),'PUT'),{params:Promise.resolve({id:'demo-nina'})})).status,403);
assert.equal((await api.catalogItem.DELETE(req('/api/admin/catalog/demo-nina',{version:1},'DELETE'),{params:Promise.resolve({id:'demo-nina'})})).status,403);
assert.equal((await api.org.PUT(req('/api/organization',{},'PUT'))).status,403);
assert.equal((await api.org.DELETE(req('/api/organization',undefined,'DELETE'))).status,403);
assert.equal((await api.adminPhoto.GET(req('/api/admin/pets/other/photo'),{params:Promise.resolve({id:'other'})})).status,403);
assert.equal((await api.login.POST(req('/api/auth/login',{email:'user@example.test',password,adminOnly:true},'POST'))).status,403);
assert.equal((await api.signup.POST(req('/api/auth/signup',{name:'Role injection',email:'bad@example.test',password,confirmation:password,role:'ADMIN'},'POST'))).status,400);
const adminCookie=await register('admin@example.test'),admin=db.prepare('SELECT id,owner_key FROM auth_accounts WHERE email=?').get('admin@example.test');
assert.equal((await api.overview.GET(req('/api/admin/overview'))).status,403,'No implicit first user/email-based admin');
globalThis.__env.ADMIN_ACCOUNT_ID=admin.id;
let login=await api.login.POST(req('/api/auth/login',{email:'admin@example.test',password,adminOnly:true},'POST'));assert.equal(login.status,200);globalThis.__cookie=login.headers.get('set-cookie').split(';')[0];const authorizedCookie=globalThis.__cookie;
const oldOrg={name:'ONG anterior',instagram:'ong_anterior',description:'Configuração anterior do dono',contact:'Contato de teste'};
db.prepare('INSERT INTO organization_settings(owner,name,instagram,description,contact,updated_at) VALUES(?,?,?,?,?,?)').run(admin.owner_key,oldOrg.name,oldOrg.instagram,oldOrg.description,oldOrg.contact,new Date().toISOString());
assert.deepEqual({...await api.showcase.getOrganization()},oldOrg);
let data=await(await api.data.GET()).json();assert.equal(data.isAdmin,true);assert.equal(data.catalog.length,3);
const animalId=crypto.randomUUID();db.prepare("INSERT INTO pets(id,owner,name,species,breed,tag,photo_key,created_at) VALUES(?,?,'Luna','CAO','Poodle',?,'private-photo',?)").run(animalId,user.owner_key,crypto.randomUUID(),new Date().toISOString());objects.set('private-photo',{body:new Uint8Array([255,216,255]),httpMetadata:{contentType:'image/jpeg'}});
let overview=await(await api.overview.GET(req('/api/admin/overview'))).json();assert.equal(overview.totals.users,2);assert.equal(overview.totals.pets,1);
const users=await(await api.users.GET(req('/api/admin/users'))).json();assert.equal(users.items.find(p=>p.id===user.id).petCount,1);assert.ok(!JSON.stringify(users).includes('password'));assert.ok(!JSON.stringify(users).includes('owner_key'));assert.ok(!JSON.stringify(users).includes('token_hash'));
let list=await(await api.pets.GET(req('/api/admin/pets'))).json();assert.equal(list.items[0].ownerEmail,'user@example.test');assert.equal((await api.adminPhoto.GET(req('/api/admin/pets/'+animalId+'/photo'),{params:Promise.resolve({id:animalId})})).status,200);
assert.equal((await(await api.pets.GET(req('/api/admin/pets?account='+admin.id))).json()).items.length,0);
assert.equal((await api.org.PUT(req('/api/organization',oldOrg,'PUT',{origin:'https://evil.test'}))).status,403);
const org={name:'Nova ONG',instagram:'https://www.instagram.com/projeto_novo/',description:'Novo projeto',contact:'Novo contato'};
assert.equal((await api.org.PUT(req('/api/organization',org,'PUT'))).status,200);
globalThis.__cookie=userCookie;data=await(await api.data.GET()).json();assert.equal(data.isAdmin,false);assert.equal(data.organization.name,'Nova ONG');assert.equal(data.organization.instagram,'projeto_novo');assert.equal(data.pets[0].name,'Luna');
globalThis.__cookie=authorizedCookie;assert.equal((await api.org.DELETE(req('/api/organization',undefined,'DELETE'))).status,200);globalThis.__cookie=userCookie;assert.equal((await(await api.data.GET()).json()).organization.name,'');
globalThis.__cookie=authorizedCookie;await api.org.PUT(req('/api/organization',{...org,instagram:''},'PUT'));assert.equal((await api.showcase.getOrganization()).instagram,'');
function profile({photo=true,version=1,name='Lola',breed='Labrador'}={}){const form=new FormData();for(const [k,v]of Object.entries({name,breed,species:'CAO',age:'1 ano',sex:'Fêmea',size:'Porte grande',personality:'Amiga dos passeios',description:'Perfil de exemplo',version}))form.set(k,String(v));if(photo)form.set('photo',new File([new Uint8Array([255,216,255,0])],'example.jpg',{type:'image/jpeg'}));return form;}
let r=await api.catalog.POST(req('/api/admin/catalog',profile({photo:false}),'POST'));assert.equal(r.status,400);
r=await api.catalog.POST(req('/api/admin/catalog',profile(),'POST'));assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).id,context={params:Promise.resolve({id})};
let catalog=await api.showcase.getCatalog();assert.equal(catalog.length,4);assert.equal(catalog.find(p=>p.id===id).breed,'Labrador');
globalThis.__cookie='';assert.equal((await api.catalogPhoto.GET(req('/api/catalog/'+id+'/photo'),context)).status,200);assert.equal((await api.adminPhoto.GET(req('/api/admin/pets/'+animalId+'/photo'),{params:Promise.resolve({id:animalId})})).status,401);
globalThis.__cookie=userCookie;assert.equal((await api.interest.POST(req('/api/interests',{petId:id},'POST'))).status,200);globalThis.__cookie=authorizedCookie;
r=await api.catalogItem.PUT(req('/api/admin/catalog/'+id,profile({photo:false,breed:'Golden Retriever'}),'PUT'),context);assert.equal(r.status,200);
r=await api.catalogItem.PUT(req('/api/admin/catalog/'+id,profile({version:1}),'PUT'),context);assert.equal(r.status,409,'Stale edit must not overwrite');assert.equal((await api.showcase.getCatalog()).find(p=>p.id===id).version,2);
r=await api.catalogItem.DELETE(req('/api/admin/catalog/'+id,{version:2},'DELETE'),context);assert.equal(r.status,200);assert.equal((await api.catalogPhoto.GET(req('/api/catalog/'+id+'/photo'),context)).status,404);assert.equal(objects.size,1,'Deleted catalog image removed; owner photo preserved');
assert.equal((await api.catalogItem.DELETE(req('/api/admin/catalog/demo-nina',{version:1},'DELETE'),{params:Promise.resolve({id:'demo-nina'})})).status,200);
await api.showcase.seedCatalog();catalog=await api.showcase.getCatalog();assert.deepEqual(catalog.map(p=>p.id).sort(),['demo-bento','demo-chico']);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pets').get().n,1);
globalThis.__cookie=userCookie;assert.equal((await api.interest.POST(req('/api/interests',{petId:'demo-nina'},'POST'))).status,404);
// Recurrences export exact hours, Unicode and escaped text; paused reminders never export.
const now=Date.parse('2026-09-23T10:00:00.000Z'),reminder={id:crypto.randomUUID(),kind:'REMINDER',active:1,nextAt:'2026-09-23T11:30:00.000Z',frequency:8,title:'AGUA',petName:'Luna, mãe; \\ 🐶\r\nEND:VEVENT'};
let ics=api.calendar.reminderCalendar(reminder,now);assert.equal((ics.match(/BEGIN:VEVENT\r\n/g)||[]).length,90);assert.ok(ics.includes('DTSTART:20260923T113000Z'));assert.ok(ics.includes('DTSTART:20260923T193000Z'));assert.ok(ics.includes('ACTION:DISPLAY\r\n'));assert.ok(ics.includes('TRIGGER:PT0S\r\n'));assert.ok(!ics.includes('\r\nEND:VEVENT\r\nEND:VEVENT'));for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
assert.throws(()=>api.calendar.reminderCalendar({...reminder,active:0},now));assert.throws(()=>api.calendar.reminderCalendar({...reminder,frequency:0},now));
ics=api.calendar.reminderCalendar({...reminder,nextAt:'2026-09-23T02:00:00.000Z'},now);assert.ok(ics.includes('DTSTART:20260923T180000Z'),'Skip overdue occurrences using original cadence');
ics=api.calendar.reminderCalendar({...reminder,frequency:1},now);assert.equal((ics.match(/BEGIN:VEVENT\r\n/g)||[]).length,720);
// Ordinary accounts delete their own active or paused reminders only.
const activeReminder=crypto.randomUUID(),pausedReminder=crypto.randomUUID(),vaccine=crypto.randomUUID(),weight=crypto.randomUUID();
for(const [id,kind,active] of [[activeReminder,'REMINDER',1],[pausedReminder,'REMINDER',0],[vaccine,'VACCINE',1],[weight,'WEIGHT',1]]){
  db.prepare("INSERT INTO care(id,owner,pet_id,kind,title,date,next_at,frequency,active,created_at) VALUES(?,?,?,?,?,'2026-09-23',?,?,?,'2026-09-23T00:00:00.000Z')")
    .run(id,user.owner_key,animalId,kind,kind==='REMINDER'?'AGUA':'Registro preservado',kind==='REMINDER'?'2026-09-24T08:00:00.000Z':null,kind==='REMINDER'?8:null,active);
}
globalThis.__cookie='';assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder},'DELETE'))).status,401);
globalThis.__cookie=authorizedCookie;assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder},'DELETE'))).status,404,'Admin cannot delete a different owner’s personal reminder');
globalThis.__cookie=userCookie;
assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder},'DELETE',{origin:'https://evil.test'}))).status,403);
assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder,owner:admin.owner_key},'DELETE'))).status,400);
assert.equal((await api.care.DELETE(req('/api/care',{id:'invalid'},'DELETE'))).status,400);
assert.equal((await api.care.DELETE(req('/api/care',{id:vaccine},'DELETE'))).status,404);
assert.equal((await api.care.DELETE(req('/api/care',{id:weight},'DELETE'))).status,404);
assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder},'DELETE'))).status,200);
assert.equal((await api.care.DELETE(req('/api/care',{id:pausedReminder},'DELETE'))).status,200);
assert.equal((await api.care.DELETE(req('/api/care',{id:activeReminder},'DELETE'))).status,404);
const afterDelete=await(await api.data.GET()).json();
assert.ok(!afterDelete.care.some(c=>c.id===activeReminder||c.id===pausedReminder));
assert.ok(afterDelete.care.some(c=>c.id===vaccine));assert.ok(afterDelete.care.some(c=>c.id===weight));assert.equal(afterDelete.pets[0].id,animalId);
console.log('PASS: owner-only reminder deletion, ordinary account access, active and paused reminders, anonymous and cross-owner denial, CSRF, strict input, health record preservation, persistence after reload.');
console.log('PASS: administrator-only routes and login, fail-closed role, CSRF, global NGO edit/remove, user and pet listings with sensitive fields excluded, persistent catalog CRUD and photos, stale edits, no reseeding deleted examples, pet preservation, interest validation, calendar cadence/escaping/alarms/pauses.');
db.close();
