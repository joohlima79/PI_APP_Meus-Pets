import { database,identity,json,fail } from "@/lib/server";
import { getCatalog, getOrganization } from "@/lib/showcase";
import { getAccount } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
export const dynamic="force-dynamic";
export async function GET(){try{
  const owner=await identity(); const db=database();
  const [pets,care,interests,guardian,organization,catalog,account]=await Promise.all([
    db.prepare("SELECT id,name,species,breed,age_months AS ageMonths,weight_grams AS weightGrams,weight_date AS weightDate,(photo_key IS NOT NULL) AS photo,tag,tag_enabled AS tagEnabled,created_at AS createdAt FROM pets WHERE owner = ? ORDER BY created_at DESC").bind(owner).all(),
    db.prepare("SELECT c.id,c.pet_id AS petId,p.name AS petName,c.kind,c.title,c.date,c.value,c.next_at AS nextAt,c.frequency,c.active,c.created_at AS createdAt FROM care c JOIN pets p ON p.id=c.pet_id WHERE c.owner=? AND p.owner=? ORDER BY c.date DESC,c.created_at DESC,c.id DESC").bind(owner,owner).all(),
    db.prepare("SELECT id,pet_id AS petId,created_at AS createdAt FROM interests WHERE owner=? ORDER BY created_at DESC").bind(owner).all(),
    db.prepare("SELECT name,phone,email,share_phone AS sharePhone,share_email AS shareEmail FROM guardians WHERE owner=?").bind(owner).first(),
    getOrganization(), getCatalog(), getAccount(),
  ]);return json({catalog,isAdmin:isAdmin(account),pets:pets.results.map(p=>({...p,photo:!!p.photo,tagEnabled:!!p.tagEnabled})),care:care.results,interests:interests.results,guardian:guardian?{...guardian,sharePhone:!!guardian.sharePhone,shareEmail:!!guardian.shareEmail}:null,organization});
}catch(e){return fail(e);}}
