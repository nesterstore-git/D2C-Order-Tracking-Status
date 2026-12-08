import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { readSessionToken, sessionCookieName } from "@/lib/session-token";

const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;
export const adminEmails = new Set(["kunwarjeet.grover@nesterstore.com", "abhinav@nesterstore.com", "devesh.singh@nesterstore.com"]);
export { sessionCookieName } from "@/lib/session-token";

export function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function createSession(userId: string) {
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);
  const session = await prisma().session.create({ data: { id: randomBytes(32).toString("hex"), userId, expiresAt } });
  return session;
}

export async function getSessionUser(token?: string) {
  const sessionId = await readSessionToken(token);
  if (!sessionId || !databaseConfigured()) return null;
  const session = await prisma().session.findUnique({ where: { id: sessionId }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await prisma().session.delete({ where: { id: session.id } });
    return null;
  }
  return session.user;
}

export async function currentUser() {
  return getSessionUser((await cookies()).get(sessionCookieName)?.value);
}

export async function destroySession(token?: string) {
  const sessionId = await readSessionToken(token);
  if (sessionId && databaseConfigured()) await prisma().session.deleteMany({ where: { id: sessionId } });
}

export async function requestUser(request: Request) {
  const token = request.headers.get("cookie")?.match(new RegExp(`(?:^|; )${sessionCookieName}=([^;]+)`))?.[1];
  return getSessionUser(token);
}

export function isAdmin(user: { role: string }) {
  return user.role === "ADMIN";
}

export function sessionCookie(value: string, expiresAt: Date) {
  return { name: sessionCookieName, value, options: { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt } };
}
