import { NextResponse } from "next/server";
import { destroySession, sessionCookieName } from "@/lib/auth";

export async function POST(request: Request) {
  const token = request.headers.get("cookie")?.match(new RegExp(`(?:^|; )${sessionCookieName}=([^;]+)`))?.[1];
  await destroySession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookieName, "", { httpOnly: true, path: "/", expires: new Date(0) });
  return response;
}
