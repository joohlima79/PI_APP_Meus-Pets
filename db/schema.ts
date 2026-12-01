import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, uniqueIndex, check } from "drizzle-orm/sqlite-core";

export const pets = sqliteTable("pets", {
  id: text("id").primaryKey(), owner: text("owner").notNull(), name: text("name").notNull(),
  species: text("species").notNull(), breed: text("breed").notNull().default("Sem raça definida"),
  ageMonths: integer("age_months"), weightGrams: integer("weight_grams"), weightDate: text("weight_date"),
  photoKey: text("photo_key"), tag: text("tag").notNull(), createdAt: text("created_at").notNull(),
  tagEnabled: integer("tag_enabled").notNull().default(0),
}, t=>[index("idx_pets_owner").on(t.owner),uniqueIndex("uk_pets_tag").on(t.tag),
  check("ck_weight_positive",sql`${t.weightGrams} IS NULL OR ${t.weightGrams} > 0`),
  check("ck_species",sql`${t.species} IN ('CAO','GATO','OUTRO')`)]);

export const care = sqliteTable("care",{
  id:text("id").primaryKey(),owner:text("owner").notNull(),petId:text("pet_id").notNull().references(()=>pets.id),
  kind:text("kind").notNull(),title:text("title").notNull(), date:text("date").notNull(),
  value:integer("value"),nextAt:text("next_at"),frequency:integer("frequency"),active:integer("active").notNull().default(1),
  createdAt:text("created_at").notNull(),
},t=>[index("idx_care_owner_date").on(t.owner,t.date),index("idx_care_pet").on(t.petId),
  check("ck_kind",sql`${t.kind} IN ('WEIGHT','VACCINE','REMINDER')`),
  check("ck_frequency",sql`${t.kind} != 'REMINDER' OR (${t.frequency} BETWEEN 1 AND 8760 AND ${t.nextAt} IS NOT NULL)`)]);

export const interests = sqliteTable("interests",{
  id:text("id").primaryKey(),owner:text("owner").notNull(),petId:text("pet_id").notNull(),createdAt:text("created_at").notNull(),
},t=>[uniqueIndex("uk_interest_owner_pet").on(t.owner,t.petId)]);

export const guardians = sqliteTable("guardians", {
  owner: text("owner").primaryKey(), name: text("name").notNull(),
  phone: text("phone").notNull().default(""), email: text("email").notNull().default(""),
  sharePhone: integer("share_phone").notNull().default(0), shareEmail: integer("share_email").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});

export const organizationSettings = sqliteTable("organization_settings", {
  owner: text("owner").primaryKey(), name: text("name").notNull(),
  instagram: text("instagram").notNull().default(""), description: text("description").notNull().default(""),
  contact: text("contact").notNull().default(""), updatedAt: text("updated_at").notNull(),
});

export const authAccounts = sqliteTable("auth_accounts", {
  id: text("id").primaryKey(), email: text("email").notNull(), name: text("name").notNull(),
  ownerKey: text("owner_key").notNull(), passwordHash: text("password_hash").notNull(),
  authVersion: integer("auth_version").notNull().default(0),
  createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [uniqueIndex("uk_auth_accounts_email").on(t.email), uniqueIndex("uk_auth_accounts_owner").on(t.ownerKey)]);
export const authSessions = sqliteTable("auth_sessions", {
  tokenHash: text("token_hash").primaryKey(), accountId: text("account_id").notNull().references(() => authAccounts.id, { onDelete: "cascade" }),
  authVersion: integer("auth_version").notNull(), expiresAt: integer("expires_at").notNull(), createdAt: integer("created_at").notNull(),
}, t => [index("idx_auth_sessions_account").on(t.accountId), index("idx_auth_sessions_expiry").on(t.expiresAt)]);
export const passwordResets = sqliteTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(), accountId: text("account_id").notNull().references(() => authAccounts.id, { onDelete: "cascade" }),
  baseVersion: integer("base_version").notNull(), expiresAt: integer("expires_at").notNull(), createdAt: integer("created_at").notNull(), usedAt: integer("used_at"),
}, t => [index("idx_password_resets_account").on(t.accountId), index("idx_password_resets_expiry").on(t.expiresAt)]);
export const authLimits = sqliteTable("auth_limits", {
  bucket: text("bucket").primaryKey(), hits: integer("hits").notNull(), expiresAt: integer("expires_at").notNull(),
}, t => [index("idx_auth_limits_expiry").on(t.expiresAt)]);

export const catalogEntries = sqliteTable("catalog_entries", {
  id: text("id").primaryKey(), name: text("name").notNull(), species: text("species").notNull(),
  breed: text("breed").notNull(), age: text("age").notNull(), sex: text("sex").notNull(), size: text("size").notNull(),
  personality: text("personality").notNull(), description: text("description").notNull(),
  photoKey: text("photo_key"), photoAsset: text("photo_asset"), position: text("position").notNull().default("50% 50%"),
  credit: text("credit").notNull().default(""), source: text("source").notNull().default(""),
  deleted: integer("deleted").notNull().default(0), version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [index("idx_catalog_visible").on(t.deleted,t.createdAt),
  check("ck_catalog_species",sql`${t.species} IN ('CAO','GATO','OUTRO')`),
  check("ck_catalog_photo",sql`${t.photoKey} IS NOT NULL OR ${t.photoAsset} IS NOT NULL`)]);
