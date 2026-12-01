import { catalog, type CatalogPet, type Organization } from "./catalog";
import { database } from "./storage";
import { defaultOrganization } from "./organization";
import { env } from "cloudflare:workers";
export const GLOBAL_ORGANIZATION = "app:global-organization";
export async function getOrganization(): Promise<Organization> {
  const stored = await database().prepare("SELECT name,instagram,description,contact FROM organization_settings WHERE owner=?").bind(GLOBAL_ORGANIZATION).first<Organization>();
  if (stored) return stored;
  // Preserve the administrator's previous configuration when upgrading from per-account settings.
  const previous = env.ADMIN_ACCOUNT_ID ? await database().prepare("SELECT o.name,o.instagram,o.description,o.contact FROM organization_settings o JOIN auth_accounts a ON a.owner_key=o.owner WHERE a.id=?").bind(env.ADMIN_ACCOUNT_ID).first<Organization>() : null;
  return previous ?? defaultOrganization;
}
export async function seedCatalog() {
  const now = new Date().toISOString();
  await database().batch(catalog.map(p => database().prepare(`INSERT INTO catalog_entries
    (id,name,species,breed,age,sex,size,personality,description,photo_asset,position,credit,source,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`)
    .bind(p.id,p.name,p.species,p.breed,p.age,p.sex,p.size,p.personality,p.description,p.image,p.position,p.credit,p.source,now,now)));
}
export async function getCatalog(): Promise<CatalogPet[]> {
  await seedCatalog();
  const rows = await database().prepare(`SELECT id,name,species,breed,age,sex,size,personality,description,position,credit,source,version,
    CASE WHEN photo_key IS NOT NULL THEN '/api/catalog/' || id || '/photo?v=' || version ELSE photo_asset END AS image
    FROM catalog_entries WHERE deleted=0 ORDER BY created_at,id`).all<CatalogPet>();
  return rows.results;
}
