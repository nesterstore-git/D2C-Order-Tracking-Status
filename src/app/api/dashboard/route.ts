import { NextResponse } from "next/server";
import { getDashboard } from "@/lib/insights";
import { requestUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request) { if (!await requestUser(request)) return NextResponse.json({ error: "Not authenticated." }, { status: 401 }); try { return NextResponse.json(await getDashboard()); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load dashboard." }, { status: 500 }); } }
