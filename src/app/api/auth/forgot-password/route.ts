import { NextResponse } from "next/server";
export async function POST(request: Request) {
  await request.json();
  return NextResponse.json({ error: "Password reset email is not configured. Contact a workspace administrator for access help." }, { status: 503 });
}
