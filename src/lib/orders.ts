import { BigQuery } from "@google-cloud/bigquery";

export type Order = {
  id: string;
  number: string;
  placedAt: string;
  fulfillment: string;
  trackingNumber: string | null;
  carrier: string | null;
  deliveryStatus: string | null;
  expectedDeliveryDate: string | null;
  destination: string | null;
  shipmentCount: number;
};

export type OrdersPage = { orders: Order[]; total: number; };

type RawOrder = {
  id: string; number: string; placed_at: { value?: string } | string; fulfillment: string;
  tracking_number: string | null; carrier: string | null; delivery_status: string | null; expected_delivery_date: string | null; destination: string | null; shipment_count: number; total_count: number;
};

function bigQuery() {
  const rawCredentials = process.env.GCP_SERVICE_ACCOUNT_JSON;
  if (!rawCredentials) throw new Error("GCP_SERVICE_ACCOUNT_JSON is not configured.");
  return new BigQuery({ projectId: process.env.GCP_PROJECT_ID || "nesterstore", credentials: JSON.parse(rawCredentials) });
}

export async function getOrders(filters: { query?: string; fulfillment?: string; delivery?: string; carrier?: string; fromDate?: string; toDate?: string; limit: number; offset: number }): Promise<OrdersPage> {
  const sql = `
    WITH shipments AS (
      SELECT 'Delhivery' AS carrier, waybill, order_id, status, destination, status_at, JSON_VALUE(raw_payload, '$.ExpectedDeliveryDate') AS expected_delivery_date
      FROM \`nesterstore.d2c_tracker.delhivery_shipments\`
      UNION ALL
      SELECT 'BlueDart', waybill, order_id, status, destination, status_at, CAST(estimated_delivery AS STRING)
      FROM \`nesterstore.d2c_tracker.bluedart_shipments\`
    ), latest_by_waybill AS (
      SELECT * FROM shipments
      QUALIFY ROW_NUMBER() OVER (PARTITION BY carrier, waybill ORDER BY status_at DESC) = 1
    ), shopify_tracking AS (
      SELECT order_id, JSON_VALUE(tracking, '$.number') AS waybill, JSON_VALUE(tracking, '$.company') AS carrier
      FROM \`nesterstore.d2c_tracker.shopify_orders\`,
        UNNEST(JSON_QUERY_ARRAY(raw_payload, '$.fulfillments')) AS fulfillment,
        UNNEST(JSON_QUERY_ARRAY(fulfillment, '$.trackingInfo')) AS tracking
      WHERE JSON_VALUE(tracking, '$.number') IS NOT NULL
    ), latest_shipments AS (
      SELECT order_id,
        ARRAY_AGG(STRUCT(waybill, carrier, status, destination, status_at, expected_delivery_date) ORDER BY status_at DESC LIMIT 1)[OFFSET(0)] AS shipment,
        COUNT(DISTINCT CONCAT(carrier, ':', waybill)) AS shipment_count
      FROM latest_by_waybill
      GROUP BY order_id
    )
    SELECT o.order_id AS id, o.order_name AS number, o.created_at AS placed_at,
      COUNT(*) OVER() AS total_count, o.fulfillment_status AS fulfillment, s.shipment.waybill AS tracking_number, s.shipment.carrier,
      s.shipment.status AS delivery_status, s.shipment.expected_delivery_date AS expected_delivery_date, s.shipment.destination AS destination,
      COALESCE(s.shipment_count, 0) AS shipment_count
    FROM \`nesterstore.d2c_tracker.shopify_orders\` o
    LEFT JOIN latest_shipments s ON s.order_id = o.order_id
    WHERE o.order_name != '#1532'
      AND (@query = '' OR LOWER(o.order_name) LIKE CONCAT('%', LOWER(@query), '%') OR EXISTS (SELECT 1 FROM shopify_tracking tracking WHERE tracking.order_id = o.order_id AND tracking.waybill LIKE CONCAT('%', @query, '%')))
      AND (@fulfillment = 'ALL' OR o.fulfillment_status = @fulfillment)
      AND (@carrier = 'ALL' OR EXISTS (SELECT 1 FROM latest_by_waybill shipment WHERE shipment.order_id = o.order_id AND shipment.carrier = @carrier))
      AND (@delivery = 'ALL' OR COALESCE(s.shipment.status, 'NOT_SHIPPED') = @delivery)
      AND (@query != '' OR @from_date = '' OR DATE(o.created_at, 'Asia/Kolkata') >= DATE(@from_date))
      AND (@query != '' OR @to_date = '' OR DATE(o.created_at, 'Asia/Kolkata') <= DATE(@to_date))
    ORDER BY o.created_at DESC
    LIMIT @limit OFFSET @offset`;
  const [rows] = await bigQuery().query({ query: sql, params: { query: filters.query || "", fulfillment: filters.fulfillment || "ALL", delivery: filters.delivery || "ALL", carrier: filters.carrier || "ALL", from_date: filters.fromDate || "", to_date: filters.toDate || "", limit: filters.limit, offset: filters.offset } });
  const rawOrders = rows as RawOrder[];
  return { total: rawOrders[0]?.total_count || 0, orders: rawOrders.map((row): Order => ({
    id: row.id,
    number: row.number,
    placedAt: typeof row.placed_at === "string" ? row.placed_at : row.placed_at.value || "",
    fulfillment: row.fulfillment,
    trackingNumber: row.tracking_number,
    carrier: row.carrier,
    deliveryStatus: row.delivery_status,
    expectedDeliveryDate: row.expected_delivery_date,
    destination: row.destination,
    shipmentCount: row.shipment_count,
  })) };
}
