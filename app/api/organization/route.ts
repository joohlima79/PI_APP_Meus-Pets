import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { GLOBAL_ORGANIZATION } from "@/lib/showcase";
import { authBody } from "@/lib/http";
import { normalizeInstagram } from "@/lib/organization";
import { database, json, fail, ApiError } from "@/lib/server";
const schema = z.object({ name: z.string().trim().min(2, "Informe o nome da ONG.").max(100), instagram: z.string().trim().max(200), description: z.string().trim().max(1200), contact: z.string().trim().max(200) }).strict();
export async function PUT(request: Request) { try {
  await requireAdmin(request); const owner = GLOBAL_ORGANIZATION; const data = schema.parse(await authBody(request)); const instagram = normalizeInstagram(data.instagram);
  if (instagram === null) throw new ApiError(400, "Use o @ da ONG ou o link do perfil no Instagram.");
  await database().prepare("INSERT INTO organization_settings (owner,name,instagram,description,contact,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,instagram=excluded.instagram,description=excluded.description,contact=excluded.contact,updated_at=excluded.updated_at")
    .bind(owner, data.name, instagram, data.description, data.contact, new Date().toISOString()).run();
  return json({ ok: true, organization: { ...data, instagram } });
} catch (e) { return fail(e); } }
export async function DELETE(request: Request) { try {
  await requireAdmin(request); const owner = GLOBAL_ORGANIZATION;
  // An empty stored row is an intentional removal, distinct from the initial default.
  await database().prepare("INSERT INTO organization_settings (owner,name,instagram,description,contact,updated_at) VALUES (?,'','','','',?) ON CONFLICT(owner) DO UPDATE SET name='',instagram='',description='',contact='',updated_at=excluded.updated_at").bind(owner, new Date().toISOString()).run();
  return json({ ok: true });
} catch (e) { return fail(e); } }
