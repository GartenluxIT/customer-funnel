import { JWT } from "google-auth-library";
import { toISO } from "@/lib/dates";

// Controleer de actuele versie in de release notes van de Google Ads API
const API_VERSION = process.env.GOOGLE_ADS_API_VERSION ?? "v23";

function privateKey() {
    return (process.env.GA_PRIVATE_KEY ?? "")
        .trim()
        .replace(/^["']|["']$/g, "")
        .replace(/\\n/g, "\n");
}

// zelfde service account als voor Analytics, maar met de Ads-scope
const auth = new JWT({
    email: process.env.GA_CLIENT_EMAIL,
    key: privateKey(),
    scopes: ["https://www.googleapis.com/auth/adwords"],
});

const CUSTOMER_IDS = (process.env.GOOGLE_ADS_CUSTOMER_IDS ?? "")
    .split(",")
    .map((id) => id.trim().replaceAll("-", ""))
    .filter(Boolean);

async function adsQuery(customerId: string, query: string) {
    const { token } = await auth.getAccessToken();
    const res = await fetch(
        `https://googleads.googleapis.com/${API_VERSION}/customers/${customerId}/googleAds:search`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
                ...(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID && {
                    "login-customer-id": process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID,
                }),
            },
            body: JSON.stringify({ query }),
            cache: "no-store",
        }
    );
    if (!res.ok) throw new Error(`Google Ads fout ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return (data.results ?? []) as any[];
}

/** Totale kosten in euro over alle accounts in GOOGLE_ADS_CUSTOMER_IDS. */
export async function getGoogleAdsSpend(start: Date, end: Date): Promise<number> {
    const perAccount = await Promise.all(
        CUSTOMER_IDS.map(async (id) => {
            try {
                const rows = await adsQuery(
                    id,
                    `SELECT metrics.cost_micros FROM customer
           WHERE segments.date BETWEEN '${toISO(start)}' AND '${toISO(end)}'`
                );
                return rows.reduce((som, r) => som + Number(r.metrics?.costMicros ?? 0), 0) / 1_000_000;
            } catch (err) {
                console.error(`Google Ads mislukt voor account ${id}:`, err);
                return 0;
            }
        })
    );
    return perAccount.reduce((som, kosten) => som + kosten, 0);
}