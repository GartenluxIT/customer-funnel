import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { JWT } from "google-auth-library";
import { clampPeriod, fromISO, toISO } from "@/lib/dates";

const GA_MIN = fromISO("2015-08-14");

const auth = new JWT({
    email: process.env.GA_CLIENT_EMAIL,
    key: process.env.GA_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
});

const client = new BetaAnalyticsDataClient({ authClient: auth });

const METRICS = [
    "sessions",
    "totalUsers",
    "newUsers",
    "screenPageViews",
    "keyEvents",
    "sessionKeyEventRate",
    "engagementRate",
    "averageSessionDuration",
] as const;

export type GaMetrics = {
    sessions: number;
    users: number;
    newUsers: number;
    pageViews: number;
    keyEvents: number;
    keyEventRate: number;      // in procenten
    engagementRate: number;    // in procenten
    avgSessionDuration: number; // in seconden
};

const EMPTY: GaMetrics = {
    sessions: 0, users: 0, newUsers: 0, pageViews: 0,
    keyEvents: 0, keyEventRate: 0, engagementRate: 0, avgSessionDuration: 0,
};


export async function getAnalyticsPerCountry(start: Date, end: Date) {
    const p = clampPeriod(start, end, GA_MIN);
    if (!p) return { NL: EMPTY, BE: EMPTY, DE: EMPTY, onbekend: EMPTY };

    const [res] = await client.runReport({
        property: `properties/${process.env.GA4_PROPERTY_ID}`,
        dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
        dimensions: [{ name: "countryId" }],
        metrics: METRICS.map((name) => ({ name })),
    });

    const perLand: Record<string, GaMetrics> = {};

    for (const row of res.rows ?? []) {
        const code = row.dimensionValues?.[0]?.value ?? "(not set)";
        const v: Record<string, number> = {};
        res.metricHeaders?.forEach((h, i) => {
            v[h.name!] = Number(row.metricValues?.[i]?.value ?? 0);
        });

        perLand[code] = {
            sessions: v.sessions ?? 0,
            users: v.totalUsers ?? 0,
            newUsers: v.newUsers ?? 0,
            pageViews: v.screenPageViews ?? 0,
            keyEvents: v.keyEvents ?? 0,
            keyEventRate: (v.sessionKeyEventRate ?? 0) * 100,
            engagementRate: (v.engagementRate ?? 0) * 100,
            avgSessionDuration: v.averageSessionDuration ?? 0,
        };
    }

    return {
        NL: perLand.NL ?? EMPTY,
        BE: perLand.BE ?? EMPTY,
        DE: perLand.DE ?? EMPTY,
        onbekend: perLand["(not set)"] ?? EMPTY,
    };
}