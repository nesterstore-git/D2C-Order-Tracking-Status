import { BigQuery } from "@google-cloud/bigquery";

function client() {
  const credentials = process.env.GCP_SERVICE_ACCOUNT_JSON;
  if (!credentials) throw new Error("GCP_SERVICE_ACCOUNT_JSON is not configured.");
  return new BigQuery({ projectId: process.env.GCP_PROJECT_ID || "nesterstore", credentials: JSON.parse(credentials) });
}

const tables = { orders: "`nesterstore.d2c_tracker.shopify_orders`", shipments: "`nesterstore.d2c_tracker.delhivery_shipments`", events: "`nesterstore.d2c_tracker.delhivery_tracking_events`", blueDartShipments: "`nesterstore.d2c_tracker.bluedart_shipments`", blueDartEvents: "`nesterstore.d2c_tracker.bluedart_tracking_events`" };

const shipmentUnion = `
  SELECT 'Delhivery' AS carrier, waybill, order_id, status, status_type, status_code, status_at, destination, JSON_VALUE(raw_payload, '$.ExpectedDeliveryDate') AS expected_delivery_date
  FROM ${tables.shipments}
  UNION ALL
  SELECT 'BlueDart', waybill, order_id, status, status_type, status_code, status_at, destination, CAST(estimated_delivery AS STRING)
  FROM ${tables.blueDartShipments}`;

type Customer = { name: string | null; email: string | null; phone: string | null; address: string | null };

function isMissingOrderItemsTable(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: number }).code === 404 && "message" in error && typeof (error as { message?: unknown }).message === "string" && (error as { message: string }).message.includes("shopify_order_items");
}

function customerFromPayload(payload: unknown): Customer {
  if (typeof payload !== "string") return { name: null, email: null, phone: null, address: null };
  try {
    const order = JSON.parse(payload) as { customer?: { firstName?: string; lastName?: string; email?: string; phone?: string }; shippingAddress?: { name?: string; address1?: string; address2?: string; city?: string; province?: string; zip?: string; country?: string; phone?: string } };
    const customer = order.customer;
    const address = order.shippingAddress;
    const name = address?.name || [customer?.firstName, customer?.lastName].filter(Boolean).join(" ") || null;
    return { name, email: customer?.email || null, phone: address?.phone || customer?.phone || null, address: address ? [address.address1, address.address2, address.city, address.province, address.zip, address.country].filter(Boolean).join(", ") || null : null };
  } catch {
    return { name: null, email: null, phone: null, address: null };
  }
}

export async function getDashboard() {
  const sql = `WITH shipments AS (${shipmentUnion}), latest_by_waybill AS (SELECT * FROM shipments QUALIFY ROW_NUMBER() OVER (PARTITION BY carrier, waybill ORDER BY status_at DESC) = 1), latest AS (SELECT order_id, ARRAY_AGG(STRUCT(waybill,carrier,status,destination,status_at,expected_delivery_date) ORDER BY status_at DESC LIMIT 1)[OFFSET(0)] shipment, COUNT(DISTINCT CONCAT(carrier, ':', waybill)) shipment_count FROM latest_by_waybill GROUP BY order_id), base AS (SELECT o.order_id,o.order_name,o.created_at,o.fulfillment_status,l.shipment,l.shipment_count FROM ${tables.orders} o LEFT JOIN latest l ON l.order_id=o.order_id WHERE DATE(o.created_at,'Asia/Kolkata') BETWEEN DATE_SUB(CURRENT_DATE('Asia/Kolkata'), INTERVAL 6 DAY) AND CURRENT_DATE('Asia/Kolkata')) SELECT * FROM base ORDER BY created_at DESC`;
  const [rows] = await client().query({ query: sql });
  const orders = rows as Array<{ order_id: string; order_name: string; created_at: { value: string }; fulfillment_status: string; shipment?: { waybill?: string; status?: string; destination?: string; status_at?: { value: string }; expected_delivery_date?: string }; shipment_count: number }>;
  const statusCount = (status: string) => orders.filter((order) => order.fulfillment_status === status).length;
  const attention = orders.filter((order) => ["UNFULFILLED", "PARTIALLY_FULFILLED", "ON_HOLD"].includes(order.fulfillment_status)).slice(0, 6).map((order) => ({ id: order.order_id, number: order.order_name, fulfillment: order.fulfillment_status, placedAt: order.created_at.value, tracking: order.shipment?.waybill || null, delivery: order.shipment?.status || null }));
  const shipments = orders.filter((order) => order.shipment?.waybill);
  const delivered = shipments.filter((order) => order.shipment?.status === "Delivered").length;
  const inTransit = shipments.filter((order) => ["In Transit", "Dispatched", "Manifested", "Pending", "Not Picked"].includes(order.shipment?.status || "")).length;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const tomorrow = new Date(`${today}T00:00:00+05:30`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(tomorrow);
  const expectedDate = (shipment: typeof shipments[number]) => shipment.shipment?.expected_delivery_date?.slice(0, 10);
  const pendingShipments = shipments.filter((order) => order.shipment?.status !== "Delivered");
  const destinations = [...shipments.reduce((counts, order) => {
    const destination = order.shipment?.destination;
    if (destination) counts.set(destination, (counts.get(destination) || 0) + 1);
    return counts;
  }, new Map<string, number>())].sort(([, left], [, right]) => right - left).slice(0, 5).map(([name, shipments]) => ({ name, shipments }));
  return { period: { from: orders.at(-1)?.created_at.value || null, to: orders[0]?.created_at.value || null }, totalOrders: orders.length, kpis: [{ label: "Fulfilled", value: statusCount("FULFILLED"), note: "Orders fully fulfilled", tone: "green" }, { label: "Partially fulfilled", value: statusCount("PARTIALLY_FULFILLED"), note: "Some items not shipped yet", tone: "amber" }, { label: "Unfulfilled", value: statusCount("UNFULFILLED"), note: "Waiting to be shipped", tone: "gray" }, { label: "On hold", value: statusCount("ON_HOLD"), note: "Needs a decision", tone: "red" }], shipmentStats: { total: shipments.length, delivered, inTransit, withoutTracking: orders.filter((order) => !order.shipment?.waybill).length }, deliveryRisk: { overdue: pendingShipments.filter((order) => { const expected = expectedDate(order); return expected && expected < today; }).length, dueSoon: pendingShipments.filter((order) => { const expected = expectedDate(order); return expected && expected >= today && expected <= tomorrowKey; }).length }, destinations, attention };
}

export async function getDeliveryDelays() {
  const sql = `WITH shipments AS (${shipmentUnion}), latest AS (SELECT * FROM shipments QUALIFY ROW_NUMBER() OVER (PARTITION BY carrier, waybill ORDER BY status_at DESC) = 1) SELECT o.order_id,o.order_name,l.carrier,l.waybill,l.status,l.destination,l.status_at,l.expected_delivery_date,DATE_DIFF(CURRENT_DATE('Asia/Kolkata'), SAFE_CAST(SUBSTR(l.expected_delivery_date, 1, 10) AS DATE), DAY) AS delay_days FROM ${tables.orders} o JOIN latest l ON l.order_id=o.order_id WHERE LOWER(l.status_code) != 'delivered' AND LOWER(l.status) != 'delivered' AND LOWER(l.status) != 'shipment delivered' AND SAFE_CAST(SUBSTR(l.expected_delivery_date, 1, 10) AS DATE) <= DATE_ADD(CURRENT_DATE('Asia/Kolkata'), INTERVAL 1 DAY) ORDER BY delay_days DESC,l.status_at DESC LIMIT 100`;
  const [rows] = await client().query({ query: sql });
  const shipments = (rows as Array<{ order_id: string; order_name: string; carrier: string; waybill: string; status: string; destination: string; status_at: { value?: string } | string; expected_delivery_date: string; delay_days: number }>).map((shipment) => ({ ...shipment, statusAt: typeof shipment.status_at === "string" ? shipment.status_at : shipment.status_at?.value || "", delayDays: Number(shipment.delay_days) }));
  const overdue = shipments.filter((shipment) => shipment.delayDays > 0);
  return { summary: { total: overdue.length, critical: overdue.filter((shipment) => shipment.delayDays >= 3).length, warning: overdue.filter((shipment) => shipment.delayDays >= 1 && shipment.delayDays < 3).length, dueToday: shipments.filter((shipment) => shipment.delayDays === 0).length, averageDelay: overdue.length ? Math.round(overdue.reduce((total, shipment) => total + shipment.delayDays, 0) / overdue.length * 10) / 10 : 0 }, shipments };
}

export async function getOrderDetail(orderId: string) {
  const itemQuery = client().query({ query: "SELECT title,variant_title,sku,quantity,unit_price,line_total,currency_code FROM `nesterstore.d2c_tracker.shopify_order_items` WHERE order_id=@orderId ORDER BY title", params: { orderId } }).catch((error: unknown) => {
    if (isMissingOrderItemsTable(error)) return [[]];
    throw error;
  });
  const [orderRows, shipmentRows, trackingRows, itemRows] = await Promise.all([
    client().query({ query: `SELECT order_id,order_name,created_at,financial_status,fulfillment_status,tracking_numbers,raw_payload FROM ${tables.orders} WHERE order_id=@orderId LIMIT 1`, params: { orderId } }),
    client().query({ query: `WITH shipments AS (${shipmentUnion}) SELECT waybill,carrier,status,status_type,status_at,destination,expected_delivery_date FROM shipments WHERE order_id=@orderId QUALIFY ROW_NUMBER() OVER (PARTITION BY carrier, waybill ORDER BY status_at DESC) = 1 ORDER BY status_at DESC`, params: { orderId } }),
    client().query({ query: `SELECT DISTINCT JSON_VALUE(tracking, '$.number') AS waybill, JSON_VALUE(tracking, '$.company') AS carrier, JSON_VALUE(tracking, '$.url') AS tracking_url FROM ${tables.orders}, UNNEST(JSON_QUERY_ARRAY(raw_payload, '$.fulfillments')) AS fulfillment, UNNEST(JSON_QUERY_ARRAY(fulfillment, '$.trackingInfo')) AS tracking WHERE order_id=@orderId AND JSON_VALUE(tracking, '$.number') IS NOT NULL`, params: { orderId } }),
    itemQuery,
  ]);
  const order = (orderRows[0] as Array<Record<string, unknown>>)[0];
  if (!order) return null;
  const shipments = shipmentRows[0] as Array<{ waybill: string; carrier: string; status: string; status_type: string; status_at: { value: string }; destination: string }>;
  const tracking = trackingRows[0] as Array<{ waybill: string; carrier: string | null; tracking_url: string | null }>;
  const shipmentByWaybill = new Map(shipments.map((shipment) => [shipment.waybill, shipment]));
  const orderedShipments = tracking.map(({ waybill, carrier, tracking_url }) => ({ ...shipmentByWaybill.get(waybill), waybill, carrier: shipmentByWaybill.get(waybill)?.carrier || carrier || "Carrier", tracking_url })).concat(shipments.filter((shipment) => !tracking.some(({ waybill }) => waybill === shipment.waybill)).map((shipment) => ({ ...shipment, tracking_url: null })));
  return { order, customer: customerFromPayload(order.raw_payload), items: itemRows[0], shipments: orderedShipments };
}

export async function getTracking(waybill: string) {
  const [shipmentRows, eventRows] = await Promise.all([
    client().query({ query: `WITH shipments AS (${shipmentUnion}) SELECT s.order_id,s.waybill,s.carrier,s.status,s.status_type,s.status_code,s.status_at,s.destination,o.order_name,s.expected_delivery_date FROM shipments s LEFT JOIN ${tables.orders} o ON o.order_id=s.order_id WHERE s.waybill=@waybill QUALIFY ROW_NUMBER() OVER (PARTITION BY s.carrier, s.waybill ORDER BY s.status_at DESC) = 1 ORDER BY s.status_at DESC LIMIT 1`, params: { waybill } }),
    client().query({ query: `WITH events AS (SELECT 'Delhivery' AS carrier,waybill,status,status_type,status_code,event_at,location,instructions,synced_at FROM ${tables.events} UNION ALL SELECT 'BlueDart',waybill,status,status_type,status_code,event_at,location,instructions,synced_at FROM ${tables.blueDartEvents}) SELECT waybill,carrier,status,status_type,status_code,event_at,location,instructions,synced_at FROM events WHERE waybill=@waybill ORDER BY event_at DESC, synced_at DESC`, params: { waybill } }),
  ]);
  const shipment = (shipmentRows[0] as Array<Record<string, unknown>>)[0] || null;
  return { shipment, events: eventRows[0] };
}
