import { database } from "./server";
export const publicTagQuery = "SELECT p.name,p.species,p.breed,p.age_months AS ageMonths,p.photo_key AS photoKey,g.name AS guardianName,CASE WHEN g.share_phone=1 THEN g.phone ELSE NULL END AS phone,CASE WHEN g.share_email=1 THEN g.email ELSE NULL END AS email FROM pets p JOIN guardians g ON g.owner=p.owner WHERE p.tag=? AND p.tag_enabled=1";
export type PublicTag = { name:string;species:string;breed:string;ageMonths:number|null;photoKey:string|null;guardianName:string;phone:string|null;email:string|null };
export async function findPublicTag(token:string) {
  if (!/^[a-f0-9-]{36}$/i.test(token)) return null;
  return database().prepare(publicTagQuery).bind(token).first<PublicTag>();
}
