import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession, databaseConfigured, sessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session-token";

export async function POST(request: Request) {
  try {
    return await login(request);
  } catch (error) {
    console.error("Login failed.", error);
    return NextResponse.json({ error: "Authentication database connection failed. Verify Render DATABASE_URL and DIRECT_URL, then redeploy." }, { status: 503 });
  }
}

async function login(request: Request) {
  if (!databaseConfigured() || !process.env.AUTH_SECRET) return NextResponse.json({ error: "Authentication is not configured. Set DATABASE_URL and AUTH_SECRET in the deployment environment." }, { status: 503 });
  const { email, password } = await request.json() as { email?: unknown; password?: unknown };
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail || typeof password !== "string") return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  const user = await prisma().user.findUnique({ where: { email: normalizedEmail } });
  if (!user?.passwordHash || !await bcrypt.compare(password, user.passwordHash)) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  const session = await createSession(user.id);
  const response = NextResponse.json({ user: { id: user.id, email: user.email } });
  response.cookies.set(sessionCookie(await createSessionToken(session.id, session.expiresAt), session.expiresAt));
  return response;
}
