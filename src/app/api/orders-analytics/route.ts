import { NextRequest, NextResponse } from "next/server";
import { requestUser } from "@/lib/auth";
import { getOrdersAnalytics } from "@/lib/insights";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!await requestUser(request)) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const fromDate = request.nextUrl.searchParams.get("fromDate") || "";
  const toDate = request.nextUrl.searchParams.get("toDate") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || fromDate > toDate) return NextResponse.json({ error: "Provide a valid date range." }, { status: 400 });
  try { return NextResponse.json(await getOrdersAnalytics(fromDate, toDate)); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load order analytics." }, { status: 500 }); }
}
