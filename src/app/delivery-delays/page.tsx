"use client";

import { useEffect, useMemo, useState } from "react";
import { PageLoader } from "../page-loader";
import { AppSidebar } from "../app-sidebar";

type Shipment = { order_id: string; order_name: string; carrier: string; waybill: string; status: string; destination: string; statusAt: string; expected_delivery_date: string; delayDays: number };
type Data = { summary: { total: number; critical: number; warning: number; dueToday: number; weightedAverageDelay: number }; shipments: Shipment[] };
type Severity = "all" | "critical" | "warning" | "due";
type ActionFilter = "all" | "needs-action" | "monitor";
type Sort = "most-late" | "least-late" | "latest-update" | "expected-first";

const formatDate = (value: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${value.slice(0, 10)}T00:00:00+05:30`));
const formatUpdate = (value: string) => value ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "No recent update";
const severity = (shipment: Shipment): Exclude<Severity, "all"> => shipment.delayDays >= 3 ? "critical" : shipment.delayDays > 0 ? "warning" : "due";

export default function DeliveryDelaysPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("ALL");
  const [action, setAction] = useState<ActionFilter>("all");
  const [activeSeverity, setActiveSeverity] = useState<Severity>("all");
  const [sort, setSort] = useState<Sort>("most-late");

  useEffect(() => {
    fetch("/api/delivery-delays").then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error);
      setData(payload);
    }).catch((reason) => setError(reason.message));
  }, []);

  const carriers = useMemo(() => [...new Set(data?.shipments.map((shipment) => shipment.carrier) || [])], [data]);
  const shipments = useMemo(() => (data?.shipments || []).filter((shipment) => `${shipment.order_name} ${shipment.waybill}`.toLowerCase().includes(query.toLowerCase())).filter((shipment) => carrier === "ALL" || shipment.carrier === carrier).filter((shipment) => activeSeverity === "all" || severity(shipment) === activeSeverity).filter((shipment) => action === "all" ? true : action === "monitor" ? shipment.delayDays === 0 : shipment.delayDays > 0).toSorted((left, right) => sort === "least-late" ? left.delayDays - right.delayDays : sort === "latest-update" ? new Date(right.statusAt).getTime() - new Date(left.statusAt).getTime() : sort === "expected-first" ? left.expected_delivery_date.localeCompare(right.expected_delivery_date) : right.delayDays - left.delayDays), [data, query, carrier, action, activeSeverity, sort]);
  const tabs: Array<{ key: Severity; label: string; count: number }> = [{ key: "all", label: "All", count: data?.shipments.length || 0 }, { key: "critical", label: "Critical · 3+ days", count: data?.summary.critical || 0 }, { key: "warning", label: "Warning · 1–2 days", count: data?.summary.warning || 0 }, { key: "due", label: "Due today", count: data?.summary.dueToday || 0 }];

  if (!data && !error) return <PageLoader label="Loading delivery delays…" />;

  return <main className="shell"><AppSidebar active="delivery-delays" /><section className="content delays-page"><header><div><h1>Expected delivery delays</h1><p>Shipments that have passed their expected delivery date or are due today.</p></div><a className="outline-link" href="/orders">View all orders</a></header>{error ? <p className="error-panel">{error}</p> : <><section className="delay-alert"><span>△</span><div><strong>{data?.summary.total || 0} shipments are past their expected delivery date</strong><p>{data?.summary.critical || 0} are critically delayed by three or more days.</p></div></section><section className="delay-kpi-grid"><DelayMetric label="Overdue shipments" value={data?.summary.total || 0} note="Past expected delivery date" tone="red" /><DelayMetric label="Critical" value={data?.summary.critical || 0} note="Three or more days late" tone="red" /><DelayMetric label="Warning" value={data?.summary.warning || 0} note="One to two days late" tone="amber" /><DelayMetric label="Due today" value={data?.summary.dueToday || 0} note="Expected by end of day" tone="blue" /><DelayMetric label="Weighted average delay" value={`${data?.summary.weightedAverageDelay || 0} days`} note="Delay-days per overdue shipment" tone="amber" /></section><section className="delays-table-card"><div className="delay-toolbar"><label className="delay-search">⌕<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search delayed order or tracking number" /></label><select className="delay-select" value={carrier} onChange={(event) => setCarrier(event.target.value)}><option value="ALL">Carrier: All</option>{carriers.map((item) => <option key={item} value={item}>{item}</option>)}</select><select className="delay-select" value={action} onChange={(event) => setAction(event.target.value as ActionFilter)}><option value="all">Action status: All</option><option value="needs-action">Needs action</option><option value="monitor">Monitor</option></select><select className="delay-select" value={sort} onChange={(event) => setSort(event.target.value as Sort)}><option value="most-late">Sort: Most late</option><option value="least-late">Sort: Least late</option><option value="latest-update">Sort: Latest update</option><option value="expected-first">Sort: Expected first</option></select></div><div className="delay-tabs">{tabs.map((tab) => <button className={activeSeverity === tab.key ? "active" : ""} key={tab.key} onClick={() => setActiveSeverity(tab.key)}>{tab.label}<b>{tab.count}</b></button>)}</div><div className="delay-table-wrap"><table className="delay-table"><thead><tr><th>ORDER</th><th>SHIPMENT · TRACKING NUMBER</th><th>EXPECTED BY</th><th>DELAY</th><th>LAST KNOWN STATUS</th><th /></tr></thead><tbody>{shipments.map((shipment) => <tr key={shipment.waybill}><td><a href={`/orders/${shipment.order_id}`}>{shipment.order_name}</a></td><td><span className="carrier">{shipment.carrier}</span><code>{shipment.waybill}</code></td><td>{formatDate(shipment.expected_delivery_date)}</td><td><span className={`delay-badge ${severity(shipment)}`}>{shipment.delayDays > 0 ? `${shipment.delayDays} day${shipment.delayDays === 1 ? "" : "s"} late` : "Due today"}</span></td><td><strong>{shipment.status}</strong><small>{shipment.destination} · {formatUpdate(shipment.statusAt)}</small></td><td><a className="delay-action" href={`/tracking/${shipment.waybill}`}>{shipment.delayDays ? "Take action" : "View"}</a></td></tr>)}{!shipments.length && <tr><td className="empty" colSpan={6}>No delayed shipments match these filters.</td></tr>}</tbody></table></div></section></>}</section></main>;
}

function DelayMetric({ label, value, note, tone }: { label: string; value: string | number; note: string; tone: string }) { return <article className="delay-kpi"><span className={`status-dot ${tone}`} /><small>{label}</small><strong>{value}</strong><p>{note}</p></article>; }

