import { BetaAnalyticsDataClient, protos } from "@google-analytics/data";
import { JWT } from "google-auth-library";
import { clampPeriod, fromISO, toISO } from "@/lib/dates";

type ReportRequest = protos.google.analytics.data.v1beta.IRunReportRequest;
// 4 = DEADLINE_EXCEEDED, 14 = UNAVAILABLE: één keer opnieuw proberen
// 13 = INTERNAL niet opnieuw: elke poging kost foutenquotum
const TIJDELIJKE_FOUTEN = new Set([4, 14]);

const GA_MIN = fromISO("2015-08-14");

function privateKey() {
    return (process.env.GA_PRIVATE_KEY ?? "")
        .trim()
        .replace(/^["']|["']$/g, "") // aanhalingstekens aan begin/eind weg
        .replace(/\\n/g, "\n");      // letterlijke \n → echte regeleinden
}

const auth = new JWT({
    email: process.env.GA_CLIENT_EMAIL,
    key: privateKey(),
    scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
});

const client = new BetaAnalyticsDataClient({ authClient: auth });

async function runReport(request: ReportRequest) {
    for (let poging = 0; ; poging++) {
        try {
            const [res] = await client.runReport(request);
            return res;
        } catch (err: any) {
            if (!TIJDELIJKE_FOUTEN.has(err?.code) || poging >= 1) throw err;
            await new Promise((r) => setTimeout(r, 1000));
        }
    }
}

export const GA_SITES = {
    gartenluex_de: {
        naam: "Gartenluex.de",
        propertyId: process.env.GA4_PROPERTY_ID,
        leadEvents: [] as string[],
        appointmentEvents: [] as string[],
        inTotaal: false,
    },
    gartenlux_de: {
        naam: "Gartenlüx DE",
        propertyId: process.env.GA4_PROPERTY_ID_DE,
        leadEvents: ["Conversie_DE-beratung-anfrage", "Conversie_DE-termin-anfrage", "Conversie_DE-Kontakt-anfrage"],
        appointmentEvents: ["Conversie_DE-termin-anfrage"],
        inTotaal: true,
    },
    gartenlux_nl: {
        naam: "Gartenlüx NL",
        propertyId: process.env.GA4_PROPERTY_ID_NL,
        leadEvents: ["offerte_aanvragen", "afspraak_maken", "contact"],
        appointmentEvents: ["afspraak_maken"],
        inTotaal: true,
    },
};

export type GaSite = keyof typeof GA_SITES;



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


export async function getAnalyticsPerCountry(start: Date, end: Date, site: GaSite = "gartenlux_nl") {
    const propertyId = GA_SITES[site].propertyId;
    const p = clampPeriod(start, end, GA_MIN);
    if (!p) return { NL: EMPTY, BE: EMPTY, DE: EMPTY, onbekend: EMPTY };

    let res;
    try {
        res = await runReport({
            property: `properties/${propertyId}`,
            dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
            dimensions: [{ name: "countryId" }],
            metrics: METRICS.map((name) => ({ name })),
        });
    } catch (err) {
        console.error(`GA4 mislukt voor ${site}:`, err);
        return { NL: EMPTY, BE: EMPTY, DE: EMPTY, onbekend: EMPTY };
    }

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

export type GoogleLeads = {
    adsSessies: number;
    adsLeads: number;
    adsAfspraken: number;
    organischSessies: number;
    organischLeads: number;
    organischAfspraken: number;
};

const EMPTY_LEADS: GoogleLeads = {
    adsSessies: 0, adsLeads: 0, adsAfspraken: 0,
    organischSessies: 0, organischLeads: 0, organischAfspraken: 0,
};

export async function getGoogleLeadsPerCountry(start: Date, end: Date, site: GaSite = "gartenlux_de") {
    const p = clampPeriod(start, end, GA_MIN);
    const { leadEvents, appointmentEvents } = GA_SITES[site];
    const alleEvents = [...new Set([...leadEvents, ...appointmentEvents])];

    const propertyId = GA_SITES[site].propertyId;

    const leeg = { NL: EMPTY_LEADS, BE: EMPTY_LEADS, DE: EMPTY_LEADS, onbekend: EMPTY_LEADS };

    if (!p || alleEvents.length === 0) return leeg;

    const perLand: Record<string, GoogleLeads> = {};
    try {
        const googleFilter = {
            filter: { fieldName: "sessionSource", stringFilter: { value: "google" } },
        };

        const [sessiesRes, leadsRes] = await Promise.all([
            runReport({
                property: `properties/${propertyId}`,
                dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
                dimensions: [{ name: "countryId" }, { name: "sessionMedium" }],
                metrics: [{ name: "sessions" }],
                dimensionFilter: googleFilter,
            }),
            runReport({
                property: `properties/${propertyId}`,
                dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
                dimensions: [{ name: "countryId" }, { name: "sessionMedium" }, { name: "eventName" }],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: {
                    andGroup: {
                        expressions: [
                            googleFilter,
                            { filter: { fieldName: "eventName", inListFilter: { values: alleEvents } } },
                        ],
                    },
                },
            }),
        ]);

        const tel = (res: typeof sessiesRes, veld: "Sessies" | "Leads") => {
            for (const row of res.rows ?? []) {
                const land = row.dimensionValues?.[0]?.value ?? "(not set)";
                const medium = row.dimensionValues?.[1]?.value;
                const waarde = Number(row.metricValues?.[0]?.value ?? 0);
                const r = (perLand[land] ??= { ...EMPTY_LEADS });
                if (medium === "cpc") r[`ads${veld}`] += waarde;
                else if (medium === "organic") r[`organisch${veld}`] += waarde;
            }
        };

        tel(sessiesRes, "Sessies");
        // tel(leadsRes, "Leads");

        for (const row of leadsRes.rows ?? []) {
            const land = row.dimensionValues?.[0]?.value ?? "(not set)";
            const medium = row.dimensionValues?.[1]?.value;
            const event = row.dimensionValues?.[2]?.value ?? "";
            const aantal = Number(row.metricValues?.[0]?.value ?? 0);

            const kanaal: "ads" | "organisch" | null =
                medium === "cpc" ? "ads" : medium === "organic" ? "organisch" : null;
            if (!kanaal) continue;

            const r = (perLand[land] ??= { ...EMPTY_LEADS });
            if (leadEvents.includes(event)) r[`${kanaal}Leads`] += aantal;
            if (appointmentEvents.includes(event)) r[`${kanaal}Afspraken`] += aantal;
        }


    } catch (err) {
        console.error(`GA4 leads mislukt voor ${site}:`, err);
        return leeg;
    }

    return {
        NL: perLand.NL ?? EMPTY_LEADS,
        BE: perLand.BE ?? EMPTY_LEADS,
        DE: perLand.DE ?? EMPTY_LEADS,
        onbekend: perLand["(not set)"] ?? EMPTY_LEADS,
    };
}

// for testing
export async function listKeyEvents() {
    const [meta] = await client.getMetadata({
        name: `properties/${process.env.GA4_PROPERTY_ID}/metadata`,
    });
    return (meta.metrics ?? [])
        .map((m) => m.apiName)
        .filter((name) => name?.startsWith("keyEvents:"));
}

export async function getTrafficSources(site: GaSite, start: Date, end: Date) {
    const p = clampPeriod(start, end, GA_MIN);
    if (!p) return {};

    try {
        const res = await runReport({
            property: `properties/${GA_SITES[site].propertyId}`,
            dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
            dimensions: [{ name: "sessionSourceMedium" }],
            metrics: [{ name: "sessions" }],
            orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
            limit: 50,
        });

        const bronnen: Record<string, number> = {};
        for (const row of res.rows ?? []) {
            const key = (row.dimensionValues?.[0]?.value ?? "(not set)").toLowerCase();
            bronnen[key] = (bronnen[key] ?? 0) + Number(row.metricValues?.[0]?.value ?? 0);
        }
        return bronnen;
    } catch (err) {
        console.error(`GA4 bronnen mislukt voor ${site}:`, err);
        return {};
    }
}

export async function getGoogleAdsCost(start: Date, end: Date, site: GaSite) {
    const p = clampPeriod(start, end, GA_MIN);
    if (!p) return 0;

    try {
        const res = await runReport({
            property: `properties/${GA_SITES[site].propertyId}`,
            dateRanges: [{ startDate: toISO(p.start), endDate: toISO(p.end) }],
            dimensions: [{ name: "sessionCampaignName" }],
            metrics: [{ name: "advertiserAdCost" }],
        });
        return Number(res.rows?.[0]?.metricValues?.[0]?.value ?? 0);
    } catch (err) {
        console.error(`Google Ads-kosten mislukt voor ${site}:`, err);
        return 0;
    }
}