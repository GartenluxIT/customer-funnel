import { serviceAccount } from "@/lib/google/google-auth";
import { toISO } from "@/lib/dates";

// Controleer de actuele versie in de release notes van de Google Ads API
const API_VERSION = process.env.GOOGLE_ADS_API_VERSION ?? "v23";

const auth = serviceAccount(["https://www.googleapis.com/auth/adwords"]);

/** Uit GOOGLE_ADS_ACCOUNTS, bijvoorbeeld "1522708641:DE,2367653393:NL". */
const ACCOUNTS = (process.env.GOOGLE_ADS_ACCOUNTS ?? process.env.GOOGLE_ADS_CUSTOMER_IDS ?? "")
    .split(",")
    .map((deel) => deel.trim())
    .filter(Boolean)
    .map((deel) => {
        const [id, land] = deel.split(":");
        return { id: id.replaceAll("-", ""), land: land?.toUpperCase() || null };
    });

export const CUSTOMER_IDS = ACCOUNTS.map((a) => a.id);
export const landVan = (id: string) => ACCOUNTS.find((a) => a.id === id)?.land ?? null;

export async function adsQuery(customerId: string, query: string) {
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

export const periode = (start: Date, end: Date) => `segments.date BETWEEN '${toISO(start)}' AND '${toISO(end)}'`;

/* ---------- cijfers ---------- */

export type AdsMetrics = {
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
    ctr: number; // in procenten
    cpc: number;
    costPerConversion: number;
    conversionRate: number; // in procenten
};

/** Afgeleide cijfers zelf berekenen uit de totalen, zodat ze ook bij optellen kloppen. */
export function metrics(spend: number, clicks: number, impressions: number, conversions: number): AdsMetrics {
    return {
        spend,
        clicks,
        impressions,
        conversions,
        ctr: impressions ? (clicks / impressions) * 100 : 0,
        cpc: clicks ? spend / clicks : 0,
        costPerConversion: conversions ? spend / conversions : 0,
        conversionRate: clicks ? (conversions / clicks) * 100 : 0,
    };
}

export function uitRij(m: any) {
    return {
        spend: Number(m?.costMicros ?? 0) / 1_000_000,
        clicks: Number(m?.clicks ?? 0),
        impressions: Number(m?.impressions ?? 0),
        conversions: Number(m?.conversions ?? 0),
    };
}

export type AdsCampaign = AdsMetrics & { id: string; naam: string; status: string };

export type Verdeling = { naam: string; conversies: number }[];

export type AdsAccount = {
    id: string;
    naam: string;
    land: string | null;
    totaal: AdsMetrics;
    campagnes: AdsCampaign[];
    perActie: Verdeling; // conversies per conversieactie, bijv. "Termin vereinbaren"
    perApparaat: Verdeling; // conversies per apparaat: mobiel, desktop, tablet
    fout?: string;
};

const APPARATEN: Record<string, string> = {
    MOBILE: "Mobiel",
    DESKTOP: "Desktop",
    TABLET: "Tablet",
    CONNECTED_TV: "Smart-tv",
    OTHER: "Overig",
};

/** Rijen met één segment en metrics.conversions → gesorteerde verdeling, zonder nullen. */
function verdeling(rijen: any[], naamVan: (r: any) => string): Verdeling {
    const per: Record<string, number> = {};
    for (const r of rijen) {
        const naam = naamVan(r);
        per[naam] = (per[naam] ?? 0) + Number(r.metrics?.conversions ?? 0);
    }
    return Object.entries(per)
        .filter(([, c]) => c > 0)
        .sort(([, a], [, b]) => b - a)
        .map(([naam, conversies]) => ({ naam, conversies }));
}

/** Totalen en campagnes per Ads-account. Een account dat faalt, krijgt `fout` in plaats van de pagina te laten crashen. */
export async function getGoogleAdsAccounts(start: Date, end: Date): Promise<AdsAccount[]> {
    const accounts = await Promise.all(
        CUSTOMER_IDS.map(async (id): Promise<AdsAccount> => {
            const land = landVan(id);
            try {
                const [klant, campagneRijen, actieRijen, apparaatRijen] = await Promise.all([
                    adsQuery(
                        id,
                        `SELECT customer.descriptive_name, metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions
             FROM customer WHERE ${periode(start, end)}`
                    ),
                    adsQuery(
                        id,
                        `SELECT campaign.id, campaign.name, campaign.status,
                    metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions
             FROM campaign
             WHERE ${periode(start, end)} AND metrics.cost_micros > 0
             ORDER BY metrics.cost_micros DESC`
                    ),
                    adsQuery(
                        id,
                        `SELECT segments.conversion_action_name, metrics.conversions
             FROM customer WHERE ${periode(start, end)} AND metrics.conversions > 0`
                    ),
                    adsQuery(
                        id,
                        `SELECT segments.device, metrics.conversions
             FROM customer WHERE ${periode(start, end)}`
                    ),
                ]);

                const t = klant.reduce(
                    (som, r) => {
                        const x = uitRij(r.metrics);
                        return {
                            spend: som.spend + x.spend,
                            clicks: som.clicks + x.clicks,
                            impressions: som.impressions + x.impressions,
                            conversions: som.conversions + x.conversions,
                        };
                    },
                    { spend: 0, clicks: 0, impressions: 0, conversions: 0 }
                );

                return {
                    id,
                    naam: klant[0]?.customer?.descriptiveName ?? id,
                    land,
                    totaal: metrics(t.spend, t.clicks, t.impressions, t.conversions),
                    campagnes: campagneRijen.map((r) => {
                        const x = uitRij(r.metrics);
                        return {
                            id: String(r.campaign?.id),
                            naam: r.campaign?.name ?? "(zonder naam)",
                            status: r.campaign?.status ?? "",
                            ...metrics(x.spend, x.clicks, x.impressions, x.conversions),
                        };
                    }),
                    perActie: verdeling(actieRijen, (r) => r.segments?.conversionActionName ?? "(onbekend)"),
                    perApparaat: verdeling(apparaatRijen, (r) => APPARATEN[r.segments?.device] ?? r.segments?.device ?? "Overig"),
                };
            } catch (err) {
                console.error(`Google Ads mislukt voor account ${id}:`, err);
                return { id, naam: id, land, totaal: metrics(0, 0, 0, 0), campagnes: [], perActie: [], perApparaat: [], fout: String(err) };
            }
        })
    );

    // Duitsland eerst, dan Nederland, dan de rest
    const volgorde = ["DE", "NL", "BE"];
    const rang = (a: AdsAccount) => {
        const i = volgorde.indexOf(a.land ?? "");
        return i === -1 ? volgorde.length : i;
    };
    return accounts.sort((a, b) => rang(a) - rang(b));
}

/** Kosten in euro per land (het land van elk account uit GOOGLE_ADS_ACCOUNTS). Eén lichte query per account. */
export async function getGoogleAdsSpendPerCountry(start: Date, end: Date): Promise<Record<string, number>> {
    const perAccount = await Promise.all(
        CUSTOMER_IDS.map(async (id) => {
            try {
                const rows = await adsQuery(id, `SELECT metrics.cost_micros FROM customer WHERE ${periode(start, end)}`);
                return [landVan(id) ?? "onbekend", rows.reduce((som, r) => som + uitRij(r.metrics).spend, 0)] as const;
            } catch (err) {
                console.error(`Google Ads mislukt voor account ${id}:`, err);
                return [landVan(id) ?? "onbekend", 0] as const;
            }
        })
    );
    const result: Record<string, number> = {};
    for (const [land, kosten] of perAccount) result[land] = (result[land] ?? 0) + kosten;
    return result;
}

/** Totale kosten in euro over alle accounts. */
export async function getGoogleAdsSpend(start: Date, end: Date): Promise<number> {
    return Object.values(await getGoogleAdsSpendPerCountry(start, end)).reduce((som, k) => som + k, 0);
}