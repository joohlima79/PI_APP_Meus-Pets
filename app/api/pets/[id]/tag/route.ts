import { z } from "zod";
import { database, identity, ownedPet, json, fail, ApiError } from "@/lib/server";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { try {
  const owner = await identity(request); const { id } = await params;
  const { enabled } = z.object({ enabled: z.boolean() }).strict().parse(await request.json());
  await ownedPet(owner, id);
  if (enabled && !await database().prepare("SELECT owner FROM guardians WHERE owner=?").bind(owner).first()) throw new ApiError(409, "Cadastre o dono antes de ativar a ficha da tag.");
  await database().prepare("UPDATE pets SET tag_enabled=? WHERE id=? AND owner=?").bind(Number(enabled), id, owner).run();
  return json({ ok: true });
} catch (e) { return fail(e); } }
