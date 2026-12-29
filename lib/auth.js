// Authentification de l'administrateur (la trésorière) : mot de passe + cookie de session signé.
import { cookies } from "next/headers";
import { createHash, createHmac, timingSafeEqual } from "crypto";

export const COOKIE_NAME = "aegcm_admin";
export const SESSION_SECONDS = 8 * 60 * 60; // 8 heures

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 8);
}

function secret() {
  const base = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
  return createHash("sha256").update(`aegcm-session:${base}`).digest();
}

function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function checkPassword(input) {
  const a = createHash("sha256").update(String(input || "")).digest();
  const b = createHash("sha256").update(process.env.ADMIN_PASSWORD || "").digest();
  return timingSafeEqual(a, b);
}

export function createSessionToken() {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires)}`;
}

function verifyToken(token) {
  if (!token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature) return false;
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(expires));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return Number(expires) > Date.now();
}

export async function isAdmin() {
  if (!adminConfigured()) return false;
  const store = await cookies();
  return verifyToken(store.get(COOKIE_NAME)?.value);
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/"
};
