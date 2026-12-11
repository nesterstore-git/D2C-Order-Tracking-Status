import { NextRequest, NextResponse } from "next/server";
import { getOrders } from "@/lib/orders";
import { requestUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const isDate = (value: string | null) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value);

export async function GET(request: NextRequest) {
  if (!await requestUser(request)) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const search = request.nextUrl.searchParams;
  const fromDate = search.get("fromDate");
  const toDate = search.get("toDate");
  if (!isDate(fromDate) || !isDate(toDate) || (fromDate && toDate && fromDate > toDate)) {
    return NextResponse.json({ error: "Provide a valid date range." }, { status: 400 });
  }
  const limit = Math.min(Math.max(Number(search.get("limit")) || 20, 1), 100);
  const page = Math.max(Number(search.get("page")) || 1, 1);
  try {
    const result = await getOrders({
      query: search.get("query") || undefined,
      fulfillment: search.get("fulfillment") || undefined,
      delivery: search.get("delivery") || undefined,
      carrier: search.get("carrier") || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      limit,
      offset: (page - 1) * limit,
    });
    return NextResponse.json({ ...result, page, limit, syncedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load orders.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
