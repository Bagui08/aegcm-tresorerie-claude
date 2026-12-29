import { NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_SECONDS, adminConfigured, checkPassword, cookieOptions, createSessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Limite simple : 5 essais ratés par adresse IP toutes les 10 minutes
const attempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

export async function POST(request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { message: "ADMIN_PASSWORD (8 caractères minimum) n'est pas défini dans .env.local." },
      { status: 500 }
    );
  }

  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  const now = Date.now();
  const entry = attempts.get(ip);
  if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
    return NextResponse.json({ message: "Trop d'essais. Réessayez dans quelques minutes." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!checkPassword(body?.password)) {
    const current = entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + WINDOW_MS };
    current.count += 1;
    attempts.set(ip, current);
    return NextResponse.json({ message: "Mot de passe incorrect." }, { status: 401 });
  }

  attempts.delete(ip);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, createSessionToken(), { ...cookieOptions, maxAge: SESSION_SECONDS });
  return response;
}
