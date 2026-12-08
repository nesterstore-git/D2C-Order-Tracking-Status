import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { adminEmails, createSession, databaseConfigured, sessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session-token";

export async function POST(request: Request) {
  try {
    return await signup(request);
  } catch (error) {
    console.error("Signup failed.", error);
    return NextResponse.json({ error: "Authentication database connection failed. Verify Render DATABASE_URL and DIRECT_URL, then redeploy." }, { status: 503 });
  }
}

async function signup(request: Request) {
  if (!databaseConfigured() || !process.env.AUTH_SECRET) return NextResponse.json({ error: "Authentication is not configured. Set DATABASE_URL and AUTH_SECRET in the deployment environment." }, { status: 503 });
  const { email, password, confirmPassword } = await request.json() as { email?: unknown; password?: unknown; confirmPassword?: unknown };
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail) || typeof password !== "string" || password.length < 8 || password !== confirmPassword) return NextResponse.json({ error: "Provide a valid email, matching passwords, and a password of at least 8 characters." }, { status: 400 });
  if (await prisma().user.findUnique({ where: { email: normalizedEmail } })) return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });
  const invite = await prisma().accessInvite.findUnique({ where: { email: normalizedEmail } });
  if (!adminEmails.has(normalizedEmail) && !invite) return NextResponse.json({ error: "Your email has not been granted access. Ask an administrator to send an invitation." }, { status: 403 });
  const user = await prisma().user.create({ data: { email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: adminEmails.has(normalizedEmail) ? "ADMIN" : "USER" } });
  if (invite) await prisma().accessInvite.delete({ where: { id: invite.id } });
  const session = await createSession(user.id);
  const response = NextResponse.json({ user: { id: user.id, email: user.email } }, { status: 201 });
  response.cookies.set(sessionCookie(await createSessionToken(session.id, session.expiresAt), session.expiresAt));
  return response;
}
