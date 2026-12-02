import { GoogleAdsApi } from "google-ads-api";

const client = new GoogleAdsApi({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    developer_token: process.env.GOOGLE_ADS_DEV_TOKEN!,
});

export async function getGoogleAdsSpend(start?: string, end?: string) {
    const customer = client.Customer({
        customer_id: process.env.GOOGLE_ADS_CUSTOMER_ID!,
        refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
    });
    const rows = await customer.query(`
    SELECT metrics.cost_micros FROM customer
    WHERE segments.date BETWEEN '${start}' AND '${end}'
  `);
    return rows.reduce((sum, r) => sum + Number(r.metrics?.cost_micros ?? 0), 0) / 1_000_000;
}