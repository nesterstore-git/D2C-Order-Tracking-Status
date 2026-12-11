"use client";

import { use, useEffect, useState } from "react";
import { PageLoader } from "../../page-loader";
import { AppSidebar } from "../../app-sidebar";

const stages = ["Manifested", "Picked up", "In transit", "Out for delivery", "Delivered"];
const fmt = (value: unknown) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(typeof value === "string" ? value : (value as { value: string }).value));
const stageIndex = (status: string, statusType: string) => {
  const normalized = status.toLowerCase();
  if (statusType === "DL" || /delivered/.test(normalized)) return 4;
  if (statusType === "OF" || /out for delivery/.test(normalized)) return 3;
  if (statusType === "IT" || /transit|arrived|departed|connected/.test(normalized)) return 2;
  if (statusType === "PU" || /picked up|pick.?up/.test(normalized)) return 1;
  return /manifest|booked|pre-transit/.test(normalized) ? 0 : -1;
};
const progressMessage = (status: string) => ({ "Manifested": "Shipment details were registered with Delhivery.", "Picked up": "Delhivery has collected the shipment.", "Dispatched": "Shipment has been dispatched and is moving through the Delhivery network.", "In Transit": "Shipment is moving through the Delhivery network.", "In transit": "Shipment is moving through the Delhivery network.", "Out for Delivery": "Shipment is out for delivery to the destination.", "Delivered": "Shipment was delivered to the recipient." }[status] || "Waiting for the latest carrier update.");
type Customer = { name: string | null; email: string | null; phone: string | null; address: string | null };
type OrderItem = { title: string; variant_title: string | null; sku: string | null; quantity: number; unit_price: string | null; line_total: string | null; currency_code: string | null };
const money = (amount: string | null, currency: string | null) => amount ? new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 }).format(Number(amount)) : "—";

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
  const customer = data?.customer as Customer | undefined;
  const items = data?.items as OrderItem[] | undefined;

  return <main className="shell"><AppSidebar active="orders" /><section className="detail-page">
    <div className="breadcrumbs"><a href="/orders">Orders</a><span>›</span><b>{String(order?.order_name || "…")}</b></div>
    <header><div><h1>Order {String(order?.order_name || "Loading…")}</h1><span className="detail-status">{String(order?.fulfillment_status || "").replaceAll("_", " ")}</span></div><div className="detail-actions"><button onClick={() => navigator.clipboard.writeText(String(order?.order_name || ""))}>Copy order number</button><a className="outline-link" href="/orders">Back to orders</a></div></header>
    <section className="summary-grid"><Info label="Placed" value={order?.created_at ? fmt(order.created_at) : "—"} /><Info label="Shipments" value={String(shipments?.length || 0)} note="Carrier tracking" /><Info label="Delivery" value={`${shipments?.filter((shipment) => ["Delivered", "SHIPMENT DELIVERED"].includes(String(shipment.status))).length || 0} of ${shipments?.length || 0} delivered`} note="Live shipment status" /><Info label="Fulfillment" value={String(order?.fulfillment_status || "—").replaceAll("_", " ")} /></section>
    <section className="order-information-grid"><CustomerCard customer={customer} /><ProductsCard items={items || []} /></section>
    <div className="detail-layout"><section><h2>Shipments ({shipments?.length || 0})</h2>{shipments?.length ? shipments.map((shipment) => <ShipmentCard key={String(shipment.waybill)} shipment={shipment} />) : <article className="empty-shipment"><strong>No shipment yet</strong><p>This order is waiting to be fulfilled. Tracking will appear here once a carrier shipment is created.</p></article>}</section><aside className="details-aside"><h2>Delivery details</h2><p><span>Destination</span>{shipments?.[0]?.destination ? String(shipments[0].destination) : "Not available"}</p><p><span>Payment</span>{String(order?.financial_status || "—").replaceAll("_", " ")}</p><p><span>Tracking numbers</span>{String(order?.tracking_numbers || "—")}</p><p><span>Order ID</span>{id}</p></aside></div>
  </section></main>;
}

function ShipmentCard({ shipment }: { shipment: Record<string, unknown> }) {
  const status = String(shipment.status || "Tracking unavailable");
  const currentStage = stageIndex(status, String(shipment.status_type || ""));
  const carrier = String(shipment.carrier || "Delhivery");
  const trackingUrl = typeof shipment.tracking_url === "string" ? shipment.tracking_url : "";
  const hasInternalTracking = Boolean(shipment.status || shipment.status_at);
  return <article className="shipment-card"><div className="shipment-head"><span className="carrier">{carrier}</span><b className="shipment-status">{status}</b></div><h3>{String(shipment.waybill)}</h3><div className="shipment-progress" aria-label={`Delivery progress: ${status}`}>{stages.map((stage, index) => <div className={index <= currentStage ? "done" : ""} key={stage}><i>{index <= currentStage ? "✓" : ""}</i><small>{stage}</small></div>)}</div><p className="shipment-update"><b>Current update:</b> {progressMessage(status)}</p><div className="shipment-meta"><p><span>Destination</span>{String(shipment.destination || "Not available")}</p><p><span>Last update</span>{shipment.status_at ? fmt(shipment.status_at) : "—"}</p></div>{hasInternalTracking ? <a className="primary-link" href={`/tracking/${shipment.waybill}`}>View full tracking</a> : trackingUrl ? <a className="primary-link" href={trackingUrl} target="_blank" rel="noreferrer">View carrier tracking</a> : <p className="shipment-update">Carrier tracking is not available yet.</p>}</article>;
}

function Info({ label, value, note }: { label: string; value: string; note?: string }) { return <article className="info-card"><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</article>; }

function CustomerCard({ customer }: { customer?: Customer }) { return <article className="order-information-card"><h2>Customer information</h2>{customer?.name || customer?.email || customer?.phone || customer?.address ? <dl><div><dt>Name</dt><dd>{customer.name || "—"}</dd></div><div><dt>Email</dt><dd>{customer.email || "—"}</dd></div><div><dt>Phone</dt><dd>{customer.phone || "—"}</dd></div><div><dt>Shipping address</dt><dd>{customer.address || "—"}</dd></div></dl> : <p>No customer information is available for this order.</p>}</article>; }
function ProductsCard({ items }: { items: OrderItem[] }) { return <article className="order-information-card"><div className="order-information-heading"><h2>Products</h2><span>{items.length} item{items.length === 1 ? "" : "s"}</span></div>{items.length ? <div className="product-list">{items.map((item) => <div key={`${item.sku}-${item.title}`}><div><strong>{item.title}</strong><small>{[item.variant_title, item.sku].filter(Boolean).join(" · ") || "Standard"}</small></div><span>Qty {item.quantity}</span><b>{money(item.line_total || item.unit_price, item.currency_code)}</b></div>)}</div> : <p>Product details will appear after the next Shopify order sync.</p>}</article>; }
