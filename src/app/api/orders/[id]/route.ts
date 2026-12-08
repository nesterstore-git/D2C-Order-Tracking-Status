import { NextResponse } from "next/server";
import { getOrderDetail } from "@/lib/insights";
import { requestUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await requestUser(request)) return NextResponse.json({ error: "Not authenticated." }, { status: 401 }); try { const data = await getOrderDetail((await params).id); return data ? NextResponse.json(data) : NextResponse.json({ error: "Order not found." }, { status: 404 }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load order." }, { status: 500 }); } }
