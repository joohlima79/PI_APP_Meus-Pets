import { z } from "zod";
import { database, identity, json, fail } from "@/lib/server";
const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome do dono.").max(100),
  phone: z.string().trim().max(24).refine(v => !v || (/^[+()\d\s-]+$/.test(v) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15), "Informe um telefone com DDD válido."),
  email: z.union([z.literal(""), z.string().trim().email("Informe um e-mail válido.").max(254)]),
  sharePhone: z.boolean(), shareEmail: z.boolean(),
}).strict().refine(d => !d.sharePhone || !!d.phone, "Preencha o telefone para exibi-lo na tag.").refine(d => !d.shareEmail || !!d.email, "Preencha o e-mail para exibi-lo na tag.");
export async function PUT(request: Request) { try {
  const owner = await identity(request); const data = schema.parse(await request.json());
  await database().prepare("INSERT INTO guardians (owner,name,phone,email,share_phone,share_email,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,phone=excluded.phone,email=excluded.email,share_phone=excluded.share_phone,share_email=excluded.share_email,updated_at=excluded.updated_at")
    .bind(owner, data.name, data.phone, data.email, Number(data.sharePhone), Number(data.shareEmail), new Date().toISOString()).run();
  return json({ ok: true });
} catch (e) { return fail(e); } }
