"use client";

import { use, useEffect, useState } from "react";
import { PageLoader } from "../../page-loader";

const stages = ["Manifested", "Picked up", "In transit", "Out for delivery", "Delivered"];
const fmt = (value: unknown) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(typeof value === "string" ? value : (value as { value: string }).value));
const stageIndex = (status: string) => ({ "Manifested": 0, "Picked up": 1, "Dispatched": 2, "In Transit": 2, "In transit": 2, "Out for Delivery": 3, "Delivered": 4 }[status] ?? -1);
const progressMessage = (status: string) => ({ "Manifested": "Shipment details were registered with Delhivery.", "Picked up": "Delhivery has collected the shipment.", "Dispatched": "Shipment has been dispatched and is moving through the Delhivery network.", "In Transit": "Shipment is moving through the Delhivery network.", "In transit": "Shipment is moving through the Delhivery network.", "Out for Delivery": "Shipment is out for delivery to the destination.", "Delivered": "Shipment was delivered to the recipient." }[status] || "Waiting for the latest carrier update.");

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${id}`).then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      setData(payload);
    }).catch((reason) => setError(reason.message)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader label="Loading order details…" />;
  if (error) return <main className="detail-page"><p className="error-panel">{error}</p></main>;

  const order = data?.order as Record<string, unknown> | undefined;
  const shipments = data?.shipments as Array<Record<string, unknown>> | undefined;

  return <main className="shell"><DetailSidebar /><section className="detail-page">
    <div className="breadcrumbs"><a href="/orders">Orders</a><span>›</span><b>{String(order?.order_name || "…")}</b></div>
    <header><div><h1>Order {String(order?.order_name || "Loading…")}</h1><span className="detail-status">{String(order?.fulfillment_status || "").replaceAll("_", " ")}</span></div><div className="detail-actions"><button onClick={() => navigator.clipboard.writeText(String(order?.order_name || ""))}>Copy order number</button><a className="outline-link" href="/orders">Back to orders</a></div></header>
    <section className="summary-grid"><Info label="Placed" value={order?.created_at ? fmt(order.created_at) : "—"} /><Info label="Shipments" value={String(shipments?.length || 0)} note="Delhivery tracking" /><Info label="Delivery" value={`${shipments?.filter((shipment) => shipment.status === "Delivered").length || 0} of ${shipments?.length || 0} delivered`} note="Live shipment status" /><Info label="Fulfillment" value={String(order?.fulfillment_status || "—").replaceAll("_", " ")} /></section>
    <div className="detail-layout"><section><h2>Shipments ({shipments?.length || 0})</h2>{shipments?.length ? shipments.map((shipment) => <ShipmentCard key={String(shipment.waybill)} shipment={shipment} />) : <article className="empty-shipment"><strong>No shipment yet</strong><p>This order is waiting to be fulfilled. Tracking will appear here once a carrier shipment is created.</p></article>}</section><aside className="details-aside"><h2>Delivery details</h2><p><span>Destination</span>{shipments?.[0]?.destination ? String(shipments[0].destination) : "Not available"}</p><p><span>Payment</span>{String(order?.financial_status || "—").replaceAll("_", " ")}</p><p><span>Tracking numbers</span>{String(order?.tracking_numbers || "—")}</p><p><span>Order ID</span>{id}</p></aside></div>
  </section></main>;
}

function ShipmentCard({ shipment }: { shipment: Record<string, unknown> }) {
  const status = String(shipment.status || "Tracking unavailable");
  const currentStage = stageIndex(status);
  const carrier = String(shipment.carrier || "Delhivery");
  const trackingUrl = typeof shipment.tracking_url === "string" ? shipment.tracking_url : "";
  const isDelhivery = carrier.toLowerCase() === "delhivery";
  return <article className="shipment-card"><div className="shipment-head"><span className="carrier">{carrier}</span><b className="shipment-status">{status}</b></div><h3>{String(shipment.waybill)}</h3><div className="shipment-progress" aria-label={`Delivery progress: ${status}`}>{stages.map((stage, index) => <div className={index <= currentStage ? "done" : ""} key={stage}><i>{index <= currentStage ? "✓" : ""}</i><small>{stage}</small></div>)}</div><p className="shipment-update"><b>Current update:</b> {progressMessage(status)}</p><div className="shipment-meta"><p><span>Destination</span>{String(shipment.destination || "Not available")}</p><p><span>Last update</span>{shipment.status_at ? fmt(shipment.status_at) : "—"}</p></div>{isDelhivery ? <a className="primary-link" href={`/tracking/${shipment.waybill}`}>View full tracking</a> : trackingUrl ? <a className="primary-link" href={trackingUrl} target="_blank" rel="noreferrer">View carrier tracking</a> : <p className="shipment-update">Carrier tracking is not available yet.</p>}</article>;
}

function Info({ label, value, note }: { label: string; value: string; note?: string }) { return <article className="info-card"><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</article>; }

function DetailSidebar() { return <aside className="sidebar"><div className="brand"><span className="brand-mark">◇</span><span><strong>Nesterstore</strong><small>Shipment tracker</small></span></div><nav><p>MENU</p><a href="/">▦ <span>Dashboard</span></a><a className="active" href="/orders">◇ <span>Orders</span></a><a href="/delivery-delays">◷ <span>Delivery delays</span></a></nav><section className="sources"><p>DATA SOURCES</p><span><i className="green" />Shopify <small>orders</small></span><span><i className="green" />Delhivery <small>live tracking</small></span><span><i className="gray" />Blue Dart <small>link-out only</small></span></section></aside>; }
