"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "./page-loader";
import { AppSidebar } from "./app-sidebar";

type Data = {
  totalOrders: number;
  period: { from: string | null; to: string | null };
  kpis: Array<{ label: string; value: number; note: string; tone: string }>;
  shipmentStats: { total: number; delivered: number; inTransit: number; withoutTracking: number };
  deliveryRisk: { overdue: number; dueSoon: number };
  destinations: Array<{ name: string; shipments: number }>;
  attention: Array<{ id: string; number: string; fulfillment: string; placedAt: string; tracking: string | null; delivery: string | null }>;
};

const date = (value: string | null) => value ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "—";
const title = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());

export function DashboardContent() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard").then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      setData(payload);
    }).catch((reason) => setError(reason.message));
  }, []);

  const delivered = data?.shipmentStats.total ? Math.round(data.shipmentStats.delivered / data.shipmentStats.total * 100) : 0;
  const transit = data?.shipmentStats.total ? Math.round(data.shipmentStats.inTransit / data.shipmentStats.total * 100) : 0;
  const highestDestinationCount = data?.destinations[0]?.shipments || 1;

  const trackShipment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const waybill = String(new FormData(event.currentTarget).get("waybill") || "").trim();
    if (waybill) router.push(`/tracking/${encodeURIComponent(waybill)}`);
  };

  if (!data && !error) return <PageLoader label="Loading dashboard insights…" />;

  return <main className="shell"><AppSidebar active="dashboard" /><section className="content dashboard"><header><div><h1>Dashboard</h1><p>{data ? `Shipping overview based on ${data.totalOrders} orders (${date(data.period.from)} – ${date(data.period.to)}).` : "Loading shipment insights…"}</p></div><a className="outline-link" href="/orders">View all orders</a></header>{error ? <p className="error-panel">{error}</p> : <><section className="track-card"><h2>Track a shipment</h2><form className="track-form" onSubmit={trackShipment}><span>⌕</span><input name="waybill" placeholder="Enter a tracking number (AWB)" required /><button>Track</button></form><p>Live data from Shopify, Delhivery, and BlueDart.</p></section><section className="kpi-grid">{data?.kpis.map((kpi) => <article className="kpi" key={kpi.label}><span className={`status-dot ${kpi.tone}`} /><b>{kpi.label}</b><strong>{kpi.value}</strong><small>{kpi.note}</small></article>)}</section><section className="insights-grid"><article className="attention-card"><div className="card-heading"><div><h2>Needs attention</h2><p>Orders that have not shipped, or shipped only in part</p></div><a href="/orders">View all orders</a></div>{data?.attention.map((order) => <a className="attention-row" href={`/orders/${order.id}`} key={order.id}><strong>{order.number}</strong><span className={`mini-badge ${order.fulfillment === "ON_HOLD" ? "red" : order.fulfillment === "PARTIALLY_FULFILLED" ? "amber" : "gray"}`}>{title(order.fulfillment)}</span><span>{order.tracking ? `${order.delivery || "Shipment"} · ${order.tracking}` : `Placed ${date(order.placedAt)}`}</span><i>›</i></a>)}</article><div className="dashboard-side"><article className="carrier-card"><h2>Shipment status</h2><p>{data?.shipmentStats.total || 0} tracked carrier shipments in this period</p><div className="status-bar"><i style={{ width: `${delivered}%` }} /><i style={{ width: `${transit}%` }} /><i style={{ width: `${100 - delivered - transit}%` }} /></div><Metric label="Delivered" value={data?.shipmentStats.delivered || 0} percent={delivered} tone="green" /><Metric label="In transit" value={data?.shipmentStats.inTransit || 0} percent={transit} tone="blue" /><Metric label="No tracking" value={data?.shipmentStats.withoutTracking || 0} percent={data?.totalOrders ? Math.round(data.shipmentStats.withoutTracking / data.totalOrders * 100) : 0} tone="gray" /></article><article className="delivery-watch-card"><div><h2>Delivery watch</h2><p>Expected delivery risk from carrier estimates</p></div><div className="watch-metrics"><span><b>{data?.deliveryRisk.overdue || 0}</b><small>Overdue</small></span><span><b>{data?.deliveryRisk.dueSoon || 0}</b><small>Due today or tomorrow</small></span></div><a className="watch-link" href="/delivery-delays">Review delivery delays</a></article></div></section><section className="destination-card"><div className="card-heading"><div><h2>Top delivery destinations</h2><p>Tracked shipments by destination in the selected period</p></div></div>{data?.destinations.length ? <div className="destination-list">{data.destinations.map((destination) => <div className="destination-row" key={destination.name}><span>{destination.name}</span><div><i style={{ width: `${destination.shipments / highestDestinationCount * 100}%` }} /></div><b>{destination.shipments}</b></div>)}</div> : <p className="dashboard-empty">No destination data is available for this period.</p>}</section></>}</section></main>;
}

function Metric({ label, value, percent, tone }: { label: string; value: number; percent: number; tone: string }) { return <div className="metric"><span><i className={`status-dot ${tone}`} />{label}</span><b>{value}</b><small>{percent}%</small></div>; }
