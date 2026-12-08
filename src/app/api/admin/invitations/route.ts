import { NextResponse } from "next/server";
import { isAdmin, requestUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await requestUser(request);
  if (!user || !isAdmin(user)) return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  const invitations = await prisma().accessInvite.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, email: true, createdAt: true } });
  return NextResponse.json({ invitations });
}

export async function POST(request: Request) {
  const user = await requestUser(request);
  if (!user || !isAdmin(user)) return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  const { email } = await request.json() as { email?: unknown };
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return NextResponse.json({ error: "Provide a valid email address." }, { status: 400 });
  if (await prisma().user.findUnique({ where: { email: normalizedEmail } })) return NextResponse.json({ error: "This email already has an account." }, { status: 409 });
  const invitation = await prisma().accessInvite.upsert({ where: { email: normalizedEmail }, update: { createdBy: user.id }, create: { email: normalizedEmail, createdBy: user.id } });
  return NextResponse.json({ invitation }, { status: 201 });
}
