// Verifica o endpoint /api/health (evidência do Relatório TCP/IP) e os cabeçalhos de segurança.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const root = process.cwd(), require = createRequire(path.join(root, 'package.json'));
const esbuild = createRequire(require.resolve('drizzle-kit'))('esbuild');
let dbUp = true;
globalThis.__env = { DB: { prepare: () => ({ first: async () => { if (!dbUp) throw new Error('down'); return { ok: 1 }; } }) } };
mkdirSync('.sites-runtime/checks', { recursive: true });
const output = path.join(root, '.sites-runtime/checks/health-bundle.mjs');
await esbuild.build({
  stdin: { contents: 'export * as health from ' + JSON.stringify(path.join(root, 'app/api/health/route.ts')) + ';', resolveDir: root, loader: 'ts' },
  outfile: output, bundle: true, format: 'esm', platform: 'node', target: 'node22', packages: 'external', tsconfig: 'tsconfig.json',
  plugins: [{ name: 'env', setup(b) {
    b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'env', namespace: 'test' }));
    b.onResolve({ filter: /^next\/headers$/ }, () => ({ path: 'headers', namespace: 'test' }));
    b.onLoad({ filter: /.*/, namespace: 'test' }, ({ path: p }) => ({ loader: 'js', contents: p === 'env' ? 'export const env=globalThis.__env;' : 'export async function headers(){return new Headers()}' }));
  } }],
});
const { health } = await import(output);
const req = (extra = {}) => { const r = new Request('https://app.test/api/health', { headers: { 'cf-ray': 'abc123-GRU', ...extra } }); r.cf = { httpProtocol: 'HTTP/2', tlsVersion: 'TLSv1.3', tlsCipher: 'AEAD-AES128-GCM-SHA256', colo: 'GRU', country: 'BR', asn: 64500 }; return r; };
let res = await health.GET(req());
assert.equal(res.status, 200);
const body = await res.json();
assert.equal(body.status, 'ok');
assert.equal(body.aplicacao.esquema, 'https');
assert.equal(body.aplicacao.protocoloHttp, 'HTTP/2');
assert.equal(body.transporte.tlsVersao, 'TLSv1.3');
assert.equal(body.transporte.protocolo, 'TCP');
assert.equal(body.transporte.portaPadrao, '443');
assert.equal(body.rede.cfRay, 'abc123-GRU');
assert.equal(body.banco.d1, 'respondendo');
assert.ok(!JSON.stringify(body).match(/cookie|password|senha|token/i), 'sem dados sensíveis');
assert.equal(res.headers.get('cache-control'), 'private, no-store');
res = await health.HEAD(req()); assert.equal(res.status, 200); assert.equal(await res.text(), '');
const h3 = req(); h3.cf.httpProtocol = 'HTTP/3'; assert.equal((await (await health.GET(h3)).json()).transporte.protocolo, 'QUIC/UDP');
dbUp = false; res = await health.GET(req()); assert.equal(res.status, 503); assert.equal((await res.json()).status, 'degraded');
assert.equal(body.rede.ipVersao, 'desconhecida');
assert.match(body.camadas.transporte, /TCP\/443 \+ TLSv1\.3/);
assert.ok(body.camadas.enlace.includes('não observável'));
{ const r6 = req({ 'cf-connecting-ip': '2001:db8::1' }); assert.equal((await (await health.GET(r6)).json()).rede.ipVersao, 'IPv6'); dbUp = true; }
// Respostas JSON da API carregam HSTS e demais cabeçalhos de segurança (lib/http.ts + lib/security-headers.ts).
{ const r = await health.GET(req()); for (const k of ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) assert.ok(r.headers.get(k), k); }
const cfg = readFileSync('next.config.ts', 'utf8');
const sh = readFileSync('lib/security-headers.ts', 'utf8');
for (const [k, v] of sh.matchAll(/"([A-Za-z-]+)": "([^"]+)"/g).map(m => [m[1], m[2]])) assert.ok(cfg.includes(k) && cfg.includes(v), 'next.config.ts diverge de security-headers: ' + k);
for (const k of ['Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']) assert.ok(cfg.includes(k), k);
console.log('PASS: /api/health (HTTP, TLS, TCP/QUIC, borda, D1 up/down, HEAD, sem dados sensíveis) e cabeçalhos de segurança.');
