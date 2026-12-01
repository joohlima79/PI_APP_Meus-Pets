import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const root=process.cwd(), require=createRequire(path.join(root,'package.json'));
const esbuild=createRequire(require.resolve('drizzle-kit'))('esbuild');
const db=new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys=ON');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()) db.exec(readFileSync('drizzle/'+file,'utf8'));
function prepared(sql,args=[]){return{bind(...values){return prepared(sql,values)},first(){return Promise.resolve(db.prepare(sql).get(...args)||null)},all(){return Promise.resolve({results:db.prepare(sql).all(...args)})},run(){const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}}}}}
globalThis.__env={DB:{prepare:prepared,batch(statements){db.exec('BEGIN');try{const result=statements.map(s=>s.run());db.exec('COMMIT');return Promise.resolve(result)}catch(e){db.exec('ROLLBACK');throw e}}},BUCKET:{get:async()=>({body:new Uint8Array([255,216,255]),httpMetadata:{contentType:'image/jpeg'}})}};
globalThis.__cookie='';globalThis.__legacy=null;globalThis.__background=[];
const modules={signup:'app/api/auth/signup/route.ts',login:'app/api/auth/login/route.ts',logout:'app/api/auth/logout/route.ts',forgot:'app/api/auth/forgot-password/route.ts',reset:'app/api/auth/reset-password/route.ts',data:'app/api/data/route.ts',pets:'app/api/pets/route.ts',guardian:'app/api/guardian/route.ts',tag:'app/api/pets/[id]/tag/route.ts',publicTag:'lib/public-tag.ts',auth:'lib/auth.ts',password:'lib/password.ts',email:'lib/email.ts'};
const entry=Object.entries(modules).map(([name,file])=>'export * as '+name+' from '+JSON.stringify(path.join(root,file))+';').join('\n');
mkdirSync('.sites-runtime/checks',{recursive:true});
const output=path.join(root,'.sites-runtime/checks/auth-bundle.mjs');
await esbuild.build({stdin:{contents:entry,resolveDir:root,loader:'ts'},outfile:output,bundle:true,format:'esm',platform:'node',target:'node22',packages:'external',tsconfig:'tsconfig.json',plugins:[{name:'test-platform',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'test'}));b.onResolve({filter:/chatgpt-auth/},()=>({path:'legacy',namespace:'test'}));b.onResolve({filter:/^next\/headers$/},()=>({path:'headers',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},({path:p})=>({loader:'js',contents:p==='env'?'export const env=globalThis.__env; export function waitUntil(p){globalThis.__background.push(p)}':p==='legacy'?'export async function getChatGPTUser(){return globalThis.__legacy}':'export async function headers(){return new Headers({cookie:globalThis.__cookie})}'}))}}]});
const api=await import(output);
const password='Uma frase segura 2026!';
function request(url,body,method='POST',extra={}){return new Request('https://app.test'+url,{method,headers:{origin:'https://app.test','content-type':'application/json',cookie:globalThis.__cookie,'cf-connecting-ip':'192.0.2.1',...extra},...(body===undefined?{}:{body:JSON.stringify(body)})})}
function credentials(email='ana@example.test'){return{name:'Ana Silva',email,password,confirmation:password,linkPrevious:false}}
function adoptCookie(r){assert.ok(r.headers.get('set-cookie'));globalThis.__cookie=r.headers.get('set-cookie').split(';')[0];return globalThis.__cookie}
async function drain(){await Promise.all(globalThis.__background.splice(0))}
const signup=(body)=>api.signup.POST(request('/api/auth/signup',body));
assert.equal((await api.data.GET()).status,401);
assert.equal((await signup({...credentials(),confirmation:'senha diferente'})).status,400);
assert.equal((await signup({...credentials(),owner:'victim'})).status,400);
assert.equal((await api.signup.POST(request('/api/auth/signup',credentials(), 'POST',{origin:'https://evil.test'}))).status,403);
assert.equal((await api.signup.POST(request('/api/auth/signup',credentials(), 'POST',{origin:''}))).status,403);
let r=await signup(credentials(' ANA@example.test '));assert.equal(r.status,201,await r.clone().text());
assert.match(r.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/);const originalCookie=adoptCookie(r);
let account=db.prepare('SELECT * FROM auth_accounts WHERE email=?').get('ana@example.test');assert.ok(account);assert.ok(!account.password_hash.includes(password));assert.match(account.password_hash,/^scrypt\$32768\$8\$3\$/);assert.ok(await api.password.verifyPassword(password,account.password_hash));assert.ok(!await api.password.verifyPassword('wrong',account.password_hash));
assert.notEqual(db.prepare('SELECT token_hash FROM auth_sessions').get().token_hash,originalCookie.split('=')[1]);
let data=await(await api.data.GET()).json();assert.equal(data.guardian.name,'Ana Silva');assert.equal(data.guardian.shareEmail,false);assert.equal(data.guardian.sharePhone,false);
const petForm=new FormData();petForm.set('name','Luna');petForm.set('species','CAO');petForm.set('weight','10');
r=await api.pets.POST(new Request('https://app.test/api/pets',{method:'POST',headers:{origin:'https://app.test',cookie:globalThis.__cookie},body:petForm}));assert.equal(r.status,201,await r.clone().text());const petId=(await r.json()).id;
data=await(await api.data.GET()).json();assert.equal(data.pets[0].name,'Luna');assert.equal(data.care[0].value,10000);
const tagToken=data.pets[0].tag;
assert.equal((await api.tag.PATCH(request('/api/pets/'+petId+'/tag',{enabled:true},'PATCH'),{params:Promise.resolve({id:petId})})).status,200);
const publicPet=await api.publicTag.findPublicTag(tagToken);assert.equal(publicPet.guardianName,'Ana Silva');assert.equal(publicPet.email,null);
assert.equal((await api.logout.POST(request('/api/auth/logout'))).status,200);assert.equal((await api.data.GET()).status,401);
globalThis.__cookie='';r=await api.login.POST(request('/api/auth/login',{email:'ANA@example.test',password}));assert.equal(r.status,200);const sessionOne=adoptCookie(r);
r=await api.login.POST(request('/api/auth/login',{email:'ana@example.test',password:'senha incorreta'}));assert.equal(r.status,401);const wrong=await r.json();
r=await api.login.POST(request('/api/auth/login',{email:'unknown@example.test',password:'senha incorreta'}));assert.equal(r.status,401);assert.deepEqual(await r.json(),wrong);
globalThis.__cookie='';r=await signup(credentials('bia@example.test'));assert.equal(r.status,201);const otherCookie=adoptCookie(r);data=await(await api.data.GET()).json();assert.equal(data.pets.length,0);assert.equal((await api.tag.PATCH(request('/api/pets/'+petId+'/tag',{enabled:false},'PATCH'),{params:Promise.resolve({id:petId})})).status,404);
globalThis.__cookie='';r=await signup(credentials('ana@example.test'));assert.equal(r.status,409);
// A contact email never proves ownership of an older ChatGPT account.
const legacyOwner='old-siwc-owner';db.prepare("INSERT INTO pets(id,owner,name,species,tag,created_at) VALUES(?,?,'Antigo','GATO',?,?)").run('old-pet',legacyOwner,crypto.randomUUID(),new Date().toISOString());
assert.equal((await signup({...credentials('old@example.test'),linkPrevious:true})).status,403);
globalThis.__legacy={userId:legacyOwner,email:'old@example.test',fullName:'Dona anterior'};
r=await signup({...credentials('old@example.test'),linkPrevious:true});assert.equal(r.status,201);adoptCookie(r);data=await(await api.data.GET()).json();assert.deepEqual(data.pets.map(p=>p.name),['Antigo']);globalThis.__legacy=null;
// No configuration must never claim that an email was sent.
globalThis.__cookie='';assert.equal((await api.forgot.POST(request('/api/auth/forgot-password',{email:'ana@example.test'}))).status,503);
Object.assign(globalThis.__env,{RESEND_API_KEY:'local-test-key',EMAIL_FROM:'Meus pets <conta@example.test>',APP_ORIGIN:'https://app.test'});
const sent=[];globalThis.fetch=async(url,init)=>{assert.equal(url,'https://api.resend.com/emails');const mail=JSON.parse(init.body);assert.deepEqual(mail.to,['ana@example.test']);sent.push(mail);return Response.json({id:'test-email'})};
const recovery=await api.forgot.POST(request('/api/auth/forgot-password',{email:'ana@example.test'}));assert.equal(recovery.status,202);await drain();assert.equal(sent.length,1);assert.ok(!sent[0].text.includes(password));
const unknown=await api.forgot.POST(request('/api/auth/forgot-password',{email:'unknown@example.test'}));assert.deepEqual(await unknown.json(),await recovery.json());await drain();assert.equal(sent.length,1);
const token=sent[0].text.match(/#token=([a-f0-9]{64})/)[1];assert.ok(!db.prepare('SELECT token_hash FROM password_resets').get().token_hash.includes(token));
assert.equal((await api.reset.POST(request('/api/auth/reset-password',{token,password:'Outra senha muito segura!',confirmation:'diferente'}))).status,400);
const change={token,password:'Outra senha muito segura!',confirmation:'Outra senha muito segura!'};
r=await api.reset.POST(request('/api/auth/reset-password',change));assert.equal(r.status,200,await r.clone().text());assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
globalThis.__cookie=sessionOne;assert.equal((await api.data.GET()).status,401);assert.equal((await api.reset.POST(request('/api/auth/reset-password',change))).status,400);
globalThis.__cookie='';assert.equal((await api.login.POST(request('/api/auth/login',{email:'ana@example.test',password}))).status,401);r=await api.login.POST(request('/api/auth/login',{email:'ana@example.test',password:change.password}));assert.equal(r.status,200);adoptCookie(r);assert.equal((await(await api.data.GET()).json()).pets[0].id,petId);
// A reset revokes only that account's sessions.
globalThis.__cookie=otherCookie;assert.equal((await api.data.GET()).status,200);
await api.forgot.POST(request('/api/auth/forgot-password',{email:'ana@example.test'}));await drain();const token2=sent[1].text.match(/#token=([a-f0-9]{64})/)[1];
const results=await Promise.all([api.reset.POST(request('/api/auth/reset-password',{...change,token:token2})),api.reset.POST(request('/api/auth/reset-password',{...change,token:token2}))]);assert.deepEqual(results.map(x=>x.status).sort(),[200,400]);
const expired=api.password.randomToken();db.prepare('INSERT INTO password_resets(token_hash,account_id,base_version,expires_at,created_at) VALUES(?,?,?,?,?)').run(await api.password.tokenHash(expired),account.id,2,Date.now()-1000,Date.now()-2000);assert.equal((await api.reset.POST(request('/api/auth/reset-password',{...change,token:expired}))).status,400);
// Invalid or revoked cookies do not fall back to a platform header identity.
globalThis.__cookie='__Host-pet_session='+'a'.repeat(64);globalThis.__legacy={userId:legacyOwner,email:'old@example.test'};assert.equal((await api.data.GET()).status,401);
for(let i=0;i<12;i++) await api.auth.rateLimit('test','one-subject',12,900);await assert.rejects(()=>api.auth.rateLimit('test','one-subject',12,900),e=>e.status===429);
console.log('PASS: account signup/login, hashed passwords and sessions, owner-first pet registration, tenant separation, legacy linking, public tag privacy, logout/revocation, CSRF, email integration contract, unknown-email response, expiring single-use reset, concurrent reset, rate limiting.');
db.close();
