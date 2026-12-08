import { NextResponse } from "next/server";
import { getTracking } from "@/lib/insights";
import { requestUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ waybill: string }> }) { if (!await requestUser(request)) return NextResponse.json({ error: "Not authenticated." }, { status: 401 }); try { return NextResponse.json(await getTracking((await params).waybill)); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load tracking." }, { status: 500 }); } }
