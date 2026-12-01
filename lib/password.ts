import { scrypt, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
// OWASP memory-constrained scrypt profile: N=2^15, r=8, p=3 (32 MiB).
const PREFIX = "scrypt$32768$8$3$";
export const DUMMY_PASSWORD_HASH = PREFIX + "00".repeat(16) + "$" + "00".repeat(64);
export function randomToken() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
function hex(bytes: Uint8Array) { return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join(""); }
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, Buffer.from(salt, "hex"), 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, result) => error ? reject(error) : resolve(result));
  });
}
export async function hashPassword(password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return PREFIX + salt + "$" + (await derive(password, salt)).toString("hex");
}
export async function verifyPassword(password: string, stored: string) {
  if (!/^scrypt\$32768\$8\$3\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(stored)) return false;
  const [, , , , salt, expected] = stored.split("$");
  return timingSafeEqual(await derive(password, salt), Buffer.from(expected, "hex"));
}
export async function tokenHash(token: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}
