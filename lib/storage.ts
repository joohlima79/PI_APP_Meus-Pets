// Bindings internos da Cloudflare: D1 (dados estruturados) e R2 (fotos). O Worker os acessa pela rede interna
// da plataforma, sem expor IP ou porta ao desenvolvedor; apenas HTTPS/443 fica público na borda.
import { env } from "cloudflare:workers";
export function database() { if (!env.DB) throw new Error("Database unavailable"); return env.DB; }
export function bucket() { if (!env.BUCKET) throw new Error("Storage unavailable"); return env.BUCKET; }
