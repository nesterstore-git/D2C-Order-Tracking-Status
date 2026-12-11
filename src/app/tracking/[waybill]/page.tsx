"use client";

import { use, useEffect, useMemo, useState } from "react";
import { PageLoader } from "../../page-loader";
import { AppSidebar } from "../../app-sidebar";

type TrackingRecord = Record<string, unknown>;
const stages = ["Manifested", "Picked up", "In transit", "Out for delivery", "Delivered"];

const value = (input: unknown) => typeof input === "string" ? input : input && typeof input === "object" && "value" in input ? String(input.value) : "";
const fmt = (input: unknown) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value(input)));
const fmtTime = (input: unknown) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value(input)));
const fmtDay = (input: unknown) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value(input)));
const fmtExpectedDelivery = (input: unknown) => {
  const dateValue = value(input).slice(0, 10);
  const date = new Date(`${dateValue}T00:00:00+05:30`);
  return dateValue && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(date) : "—";
};
const stageIndex = (status: string, statusType: string, statusCode: string) => {
  const normalized = `${status} ${statusCode}`.toLowerCase();
  if (statusType === "DL" || /delivered/.test(normalized)) return 4;
  if (statusType === "OF" || /out for delivery/.test(normalized)) return 3;
  if (statusType === "IT" || /transit|arrived|departed|connected/.test(normalized)) return 2;
  if (statusType === "PU" || /picked up|pick.?up/.test(normalized)) return 1;
  if (/manifest|booked|pre-transit/.test(normalized)) return 0;
  return -1;
};
const dayKey = (input: unknown) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(value(input)));
const progressMessage = (status: string) => ({ "Manifested": "Shipment details were registered with Delhivery.", "Picked up": "Delhivery has collected the shipment.", "Dispatched": "Shipment has been dispatched and is moving through the Delhivery network.", "In Transit": "Shipment is moving through the Delhivery network.", "In transit": "Shipment is moving through the Delhivery network.", "Out for Delivery": "Shipment is out for delivery to the destination.", "Delivered": "Shipment was delivered to the recipient." }[status] || "Waiting for the latest carrier update.");

function timelineTone(event: TrackingRecord, index: number) {
  const status = value(event.status).toLowerCase();
  const statusType = value(event.status_type);
  const instructions = value(event.instructions).toLowerCase();
  if (statusType === "DL" || /delivered/.test(status)) return "complete";
  if (index === 0 || ["IT", "OF", "PU"].includes(statusType) || ["picked up", "out for delivery"].includes(status) || /shipment (picked up|received at facility)|manifest/.test(instructions)) return "active";
  return "neutral";
}

export default function TrackingPage({ params }: { params: Promise<{ waybill: string }> }) {
  const { waybill } = use(params);
  const [data, setData] = useState<{ shipment?: TrackingRecord; events?: TrackingRecord[]; error?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/tracking/${waybill}`).then((response) => response.json()).then(setData).catch(() => setData({ error: "Unable to load tracking details." })).finally(() => setLoading(false));
  }, [waybill]);

  const shipment = data?.shipment;
  const events = data?.events || [];
  const status = value(shipment?.status);
  const currentStage = useMemo(() => stageIndex(status, value(shipment?.status_type), value(shipment?.status_code)), [shipment?.status_code, shipment?.status_type, status]);
  const timelineEvents = useMemo(() => {
    const eventKeys = new Set<string>();
    return events.filter((event) => {
      const key = [value(event.event_at), value(event.status), value(event.status_code), value(event.location), value(event.instructions)].join("|");
      if (!value(event.event_at) || eventKeys.has(key)) return false;
      eventKeys.add(key);
      return true;
    });
  }, [events]);
  const eventDays = useMemo(() => {
    const groups = new Map<string, TrackingRecord[]>();
    timelineEvents.forEach((event) => {
      const key = event.event_at ? dayKey(event.event_at) : "unknown";
      groups.set(key, [...(groups.get(key) || []), event]);
    });
    return [...groups.values()];
  }, [timelineEvents]);
  const routeStops = useMemo(() => {
    const locations = new Set<string>();
    return events.slice().reverse().filter((event) => {
      const location = value(event.location);
      const key = location.toLocaleLowerCase("en-IN").replace(/[^a-z0-9]/g, "");
      if (!key || locations.has(key)) return false;
      locations.add(key);
      return true;
    });
  }, [events]);

  if (loading) return <PageLoader label="Loading shipment tracking…" />;

  return <main className="tracking-shell">
    <AppSidebar active="orders" />
    <section className="tracking-content">
      <div className="tracking-breadcrumbs"><a href="/orders">Orders</a><span>›</span><a href={`/orders/${value(shipment?.order_id)}`}>{value(shipment?.order_id) || "Order"}</a><span>›</span><b>Tracking {waybill}</b></div>
      <header className="tracking-header">
        <div><div className="tracking-kicker"><span className="status-pill">{value(shipment?.carrier) || "Carrier"}</span><span className="current-label">Shipment {value(shipment?.order_id) || "—"}</span></div><h1>{waybill}</h1><p>{shipment?.status_at ? `Updated ${fmt(shipment.status_at)}` : "Loading shipment details…"}</p></div>
        <div className="tracking-actions"><button onClick={() => navigator.clipboard.writeText(waybill)}>Copy tracking number</button>{value(shipment?.carrier) === "Delhivery" && <a href={`https://www.delhivery.com/track/package/${waybill}`} target="_blank" rel="noreferrer">Open on Delhivery</a>}</div>
      </header>
      {data?.error ? <div className="error-panel">{data.error}</div> : <>
        <section className="tracking-summary">
          <Info label="Order" value={value(shipment?.order_id) || "—"} note="Shopify order ID" />
          <Info label="Destination" value={value(shipment?.destination) || "—"} note="Carrier destination" />
          <Info label="Current status" value={status || "Loading…"} note={value(shipment?.status_code) || "No status code"} />
          <Info label="Last update" value={shipment?.status_at ? fmt(shipment.status_at) : "—"} note={value(shipment?.status_type) || "Tracking event"} />
          <Info label="Expected delivery" value={fmtExpectedDelivery(shipment?.expected_delivery_date)} note="Carrier estimate" />
        </section>
        <section className="tracking-progress-card"><div className="progress-card-header"><div><div className="progress-reference"><span className="carrier">Delhivery</span><strong>Shipment {value(shipment?.order_name) || value(shipment?.order_id) || "—"}</strong></div><code>{waybill}</code></div><span className={`progress-status ${status === "Delivered" ? "complete" : ""}`}>{status || "Awaiting update"}</span></div><div className="tracking-progress">{stages.map((stage, index) => <div className={index <= currentStage ? "done" : ""} key={stage}><i>{index <= currentStage ? "✓" : ""}</i><strong>{stage}</strong></div>)}</div><p className="progress-update"><b>Current update:</b> {progressMessage(status)}{shipment?.status_at ? ` Updated ${fmt(shipment.status_at)}.` : ""}</p></section>
        <section className="tracking-grid"><article className="tracking-history"><div className="section-heading"><h2>Scan history</h2><span>{timelineEvents.length} event{timelineEvents.length === 1 ? "" : "s"}</span></div>{timelineEvents.length ? <div className="scan-timeline">{eventDays.map((dayEvents, dayIndex) => <section className="scan-day" key={dayEvents[0]?.event_at ? dayKey(dayEvents[0].event_at) : `unknown-${dayIndex}`}><div className="scan-day-heading"><strong>{dayEvents[0]?.event_at ? fmtDay(dayEvents[0].event_at) : "Unknown date"}</strong><span>{dayEvents.length} scan{dayEvents.length === 1 ? "" : "s"}</span></div>{dayEvents.map((event, index) => <div className="timeline-event" key={`${value(event.event_at)}-${index}`}><time>{event.event_at ? fmtTime(event.event_at) : "—"}</time><span className={`timeline-node ${timelineTone(event, timelineEvents.indexOf(event))}`} /><div><strong>{value(event.status) || "Shipment update"}</strong><p>{value(event.location) || "Location unavailable"}</p>{value(event.instructions) && <small>{value(event.instructions)}</small>}</div></div>)}</section>)}</div> : <p className="empty-history">No scan history is available for this shipment.</p>}</article>
          <aside className="tracking-details"><h2>Delivery details</h2><Detail label="Order ID" value={value(shipment?.order_id)} /><Detail label="Destination" value={value(shipment?.destination)} /><Detail label="Waybill" value={waybill} /><Detail label="Expected delivery" value={fmtExpectedDelivery(shipment?.expected_delivery_date)} /><Detail label="Last scan" value={value(events[0]?.location)} /><section className="route-card"><h2>Route</h2>{routeStops.length ? <div className="route-journey">{routeStops.map((stop, index) => { const isDelivered = value(stop.status).toLowerCase() === "delivered"; const tone = isDelivered ? "complete" : index === routeStops.length - 1 ? "active" : index === 0 ? "origin" : "neutral"; return <div className="route-stop" key={`${value(stop.location)}-${index}`}><i className={tone} /><div><strong>{value(stop.location)}</strong><small>{index === 0 ? `Origin · ${value(stop.status)}` : `${value(stop.status)}${stop.event_at ? ` · ${fmtTime(stop.event_at)}` : ""}`}</small></div></div>; })}</div> : <p className="empty-route">Route updates will appear after the first carrier scan.</p>}</section></aside>
        </section>
      </>}
    </section>
  </main>;
}

function Info({ label, value: displayValue, note }: { label: string; value: string; note: string }) { return <article className="tracking-info"><small>{label}</small><strong>{displayValue}</strong><span>{note}</span></article>; }
function Detail({ label, value: displayValue }: { label: string; value: string }) { return <p><span>{label}</span><strong>{displayValue || "—"}</strong></p>; }
