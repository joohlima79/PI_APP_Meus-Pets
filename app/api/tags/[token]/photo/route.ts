import { findPublicTag } from "@/lib/public-tag";
import { bucket, fail } from "@/lib/server";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ token:string }> }) { try {
  const pet = await findPublicTag((await params).token);
  if (!pet?.photoKey) return new Response("Foto indisponível", {status:404,headers:{"Cache-Control":"no-store"}});
  const file = await bucket().get(pet.photoKey);
  if (!file) return new Response("Foto indisponível", {status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(file.body, {headers:{"Content-Type":file.httpMetadata?.contentType || "image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
} catch(e) { return fail(e); } }
