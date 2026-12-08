import { redirect } from "next/navigation";

export default async function TrackingLookupPage({ searchParams }: { searchParams: Promise<{ waybill?: string }> }) {
  const waybill = (await searchParams).waybill?.trim();
  redirect(waybill ? `/tracking/${encodeURIComponent(waybill)}` : "/orders");
}
