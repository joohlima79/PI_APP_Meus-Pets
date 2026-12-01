import type { Organization } from "./catalog";
export const defaultOrganization: Organization = {
  name: "Adote um Vira-lata",
  instagram: "adoteumviralata",
  description: "Projeto de extensão da UFPE. Divulga animais castrados e saudáveis e apoia protetores. O projeto não recolhe animais.",
  contact: "",
};

export function normalizeInstagram(input: string): string | null {
  let handle = input.trim();
  if (!handle) return "";
  if (/^https?:\/\//i.test(handle)) {
    let url: URL;
    try { url = new URL(handle); } catch { return null; }
    if (!["instagram.com", "www.instagram.com"].includes(url.hostname.toLowerCase()) || url.username || url.password || url.port) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return null;
    handle = parts[0];
  }
  handle = handle.replace(/^@/, "");
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.]{0,29}$/.test(handle) || handle.endsWith(".") || handle.includes("..") || ["p", "reel", "reels", "stories", "explore", "accounts", "direct"].includes(handle.toLowerCase())) return null;
  return handle;
}
export function instagramUrl(handle: string) { return "https://www.instagram.com/" + encodeURIComponent(handle) + "/"; }
