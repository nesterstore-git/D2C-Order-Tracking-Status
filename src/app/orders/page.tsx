"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppSidebar } from "../app-sidebar";
import type { Order } from "@/lib/orders";
import { DateRangePicker } from "../date-range-picker";

const fulfillmentOptions = ["ALL", "FULFILLED", "UNFULFILLED", "PARTIALLY_FULFILLED", "ON_HOLD", "FULFILLMENT_NOT_REQUIRED"];
const deliveryOptions = ["ALL", "Delivered", "In Transit", "Manifested", "Pending", "Not Picked", "RTO", "NOT_SHIPPED"];

function label(value: string | null, type: "fulfillment" | "delivery") {
  if (!value || value === "NOT_SHIPPED") return type === "delivery" ? "Not shipped" : "No shipment needed";
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function tone(value: string | null, type: "fulfillment" | "delivery") {
  const normalized = value || "NOT_SHIPPED";
  if (normalized === "FULFILLED" || normalized === "Delivered") return "success";
  if (normalized === "PARTIALLY_FULFILLED" || normalized === "Manifested") return "warning";
  if (normalized === "ON_HOLD" || normalized === "RTO") return "danger";
  if (normalized === "In Transit") return "info";
  return type === "delivery" ? "neutral" : "neutral";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

function formatExpectedDeliveryDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00+05:30`);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(date);
}

function dateInputValue(daysAgo = 0) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [query, setQuery] = useState("");
  const [fulfillment, setFulfillment] = useState("ALL");
  const [delivery, setDelivery] = useState("ALL");
  const [carrier, setCarrier] = useState("ALL");
  const [fromDate, setFromDate] = useState(() => dateInputValue(6));
  const [toDate, setToDate] = useState(() => dateInputValue());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncedAt, setSyncedAt] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const setDatePreset = (days: number) => {
    setFromDate(dateInputValue(days - 1));
    setToDate(dateInputValue());
  };
  const isDatePreset = (days: number) => fromDate === dateInputValue(days - 1) && toDate === dateInputValue();

  const loadOrders = useCallback(async () => {
    setLoading(true); setError("");
    const params = new URLSearchParams({ query, fulfillment, delivery, carrier, fromDate, toDate, page: String(page), limit: String(pageSize) });
    const response = await fetch(`/api/orders?${params}`);
    const payload = await response.json();
    if (!response.ok) { setError(payload.error || "Unable to load orders."); setOrders([]); }
    else { setOrders(payload.orders); setTotal(payload.total); setSyncedAt(payload.syncedAt); }
    setLoading(false);
  }, [query, fulfillment, delivery, carrier, fromDate, toDate, page]);

  useEffect(() => { setPage(1); }, [query, fulfillment, delivery, carrier, fromDate, toDate]);
  useEffect(() => { const timer = window.setTimeout(loadOrders, 250); return () => window.clearTimeout(timer); }, [loadOrders]);

  const totals = useMemo(() => ({ all: orders.length, unfulfilled: orders.filter((order) => order.fulfillment === "UNFULFILLED").length, partial: orders.filter((order) => order.fulfillment === "PARTIALLY_FULFILLED").length, fulfilled: orders.filter((order) => order.fulfillment === "FULFILLED").length, hold: orders.filter((order) => order.fulfillment === "ON_HOLD").length }), [orders]);

  return <main className="shell">
    <AppSidebar active="orders" />
    <section className="content" id="orders">
      <header><div><h1>Orders</h1><p>Find any order and see where each of its shipments is right now.</p></div><div className="sync"><span><i className="green" />{syncedAt ? `Synced ${formatDate(syncedAt)}` : "Loading data"}</span><button onClick={loadOrders}>Refresh data</button></div></header>
      <div className="date-breakdown" aria-label="Quick date ranges"><button className={isDatePreset(7) ? "active" : ""} onClick={() => setDatePreset(7)}>7D</button><button className={isDatePreset(14) ? "active" : ""} onClick={() => setDatePreset(14)}>14D</button><button className={isDatePreset(30) ? "active" : ""} onClick={() => setDatePreset(30)}>30D</button><DateRangePicker from={fromDate} to={toDate} onApply={(nextFrom, nextTo) => { setFromDate(nextFrom); setToDate(nextTo); }} /></div>
      <div className="filters"><label className="search">⌕<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by order number or tracking number (AWB)" /></label><Select value={fulfillment} onChange={setFulfillment} options={fulfillmentOptions} prefix="Fulfillment" /><Select value={carrier} onChange={setCarrier} options={["ALL", "Delhivery", "BlueDart"]} prefix="Carrier" /><Select value={delivery} onChange={setDelivery} options={deliveryOptions} prefix="Delivery" /></div>
      <section className="table-card"><div className="tabs"><Tab text="All orders" count={totals.all} active onClick={() => setFulfillment("ALL")} /><Tab text="Unfulfilled" count={totals.unfulfilled} onClick={() => setFulfillment("UNFULFILLED")} /><Tab text="Partially fulfilled" count={totals.partial} onClick={() => setFulfillment("PARTIALLY_FULFILLED")} /><Tab text="Fulfilled" count={totals.fulfilled} onClick={() => setFulfillment("FULFILLED")} /><Tab text="On hold" count={totals.hold} onClick={() => setFulfillment("ON_HOLD")} /></div>
        <div className="table-wrap"><table><thead><tr><th>ORDER</th><th>PLACED</th><th>FULFILLMENT</th><th>SHIPMENTS · TRACKING NUMBER</th><th>EXPECTED DELIVERY</th><th>DELIVERY STATUS</th><th /></tr></thead><tbody>{loading ? <tr><td colSpan={7} className="empty"><span className="table-loader"><i className="loader-spinner" />Loading orders from BigQuery…</span></td></tr> : error ? <tr><td colSpan={7} className="empty error">{error} Add server credentials to <code>.env.local</code> and refresh.</td></tr> : orders.map((order) => <tr className="orders-row" key={order.id} tabIndex={0} role="link" aria-label={`Open order ${order.number}`} onClick={() => router.push(`/orders/${order.id}`)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); router.push(`/orders/${order.id}`); } }}><td className="order">{order.number}</td><td>{formatDate(order.placedAt)}</td><td><Badge value={order.fulfillment} type="fulfillment" /></td><td>{order.trackingNumber ? <div className="tracking"><span className="carrier">{order.carrier || "Carrier"}</span><code>{order.trackingNumber}</code>{order.shipmentCount > 1 && <small>+{order.shipmentCount - 1} more shipment{order.shipmentCount > 2 ? "s" : ""}</small>}</div> : <span className="muted">{order.fulfillment === "FULFILLMENT_NOT_REQUIRED" ? "No shipment needed" : "No shipment yet"}</span>}</td><td>{formatExpectedDeliveryDate(order.expectedDeliveryDate)}</td><td><Badge value={order.deliveryStatus} type="delivery" />{order.destination && <small className="destination">{order.destination}</small>}</td><td className="chevron">›</td></tr>)}</tbody></table></div><footer><span>Showing {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} orders</span><div className="pagination"><button disabled={page === 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span><button disabled={page * pageSize >= total || loading} onClick={() => setPage((current) => current + 1)}>Next</button></div></footer></section>
    </section>
  </main>;
}

function Select({ value, onChange, options, prefix }: { value: string; onChange: (value: string) => void; options: string[]; prefix: string }) { return <label className="select"><span>{prefix}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option} value={option}>{option === "ALL" ? "All" : label(option, prefix === "Delivery" ? "delivery" : "fulfillment")}</option>)}</select></label>; }
function Tab({ text, count, active, onClick }: { text: string; count: number; active?: boolean; onClick: () => void }) { return <button className={active ? "tab active-tab" : "tab"} onClick={onClick}>{text}<b>{count}</b></button>; }
function Badge({ value, type }: { value: string | null; type: "fulfillment" | "delivery" }) { const status = value || "NOT_SHIPPED"; return <span className={`badge ${tone(status, type)}`}><i />{label(status, type)}</span>; }
