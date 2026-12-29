import { cache } from "react";
import { metrics, type AdsCampaign, type AdsMetrics } from "@/lib/google/google-ads";

/*
 * ChatGPT Ads (OpenAI Ads API): spend, impressions, clicks and conversions, in total, per country and per campaign.
 * Docs: https://developers.openai.com/ads/api-reference/insights
 * One API key belongs to one ad account (OPENAI_ADS_API_KEY). A partner key may also need the account id
 * (OPENAI_ADS_ACCOUNT_ID, sent as the OpenAI-Ad-Account header).
 */

const BASE = "https://api.ads.openai.com/v1";
const KEY = process.env.OPENAI_ADS_API_KEY;
const ACCOUNT_ID = process.env.OPENAI_ADS_ACCOUNT_ID;

export const CHATGPT_CONFIGURED = !!KEY;

function headers(): HeadersInit {
    return {
        Authorization: `Bearer ${KEY}`,
        ...(ACCOUNT_ID ? { "OpenAI-Ad-Account": ACCOUNT_ID } : {}),
    };
}

async function get(path: string, params?: URLSearchParams): Promise<any> {
    const res = await fetch(`${BASE}${path}${params ? `?${params}` : ""}`, { headers: headers(), cache: "no-store" });
    const text = await res.text();
    if (!res.ok) throw new Error(`ChatGPT Ads fout ${res.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
}

/** The ad account's time zone: the API reads every date range in it. Falls back to Dutch time. */
const accountTimezone = cache(async (): Promise<string> => {
    try {
        const account = await get("/ad_account");
        return account.timezone ?? account.time_zone ?? account.timezone_name ?? "Europe/Amsterdam";
    } catch {
        return "Europe/Amsterdam";
    }
});

/** Midnight at the start of `iso` (yyyy-mm-dd) in `timeZone`, as Unix seconds. */
function midnight(iso: string, timeZone: string) {
    const utc = Date.parse(`${iso}T00:00:00Z`);
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(new Date(utc));
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT"; // "GMT+1", "GMT+2", "GMT"
    const [, sign, h, m] = offset.match(/GMT([+-])?(\d{1,2})?(?::(\d{2}))?/) ?? [];
    const minutes = (Number(h ?? 0) * 60 + Number(m ?? 0)) * (sign === "-" ? -1 : 1);
    return Math.round((utc - minutes * 60_000) / 1000);
}

const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Insights rows of the whole ad account, with every page of results. Full days from start to end (inclusive). */
async function insights(startISO: string, endISO: string, options: { level: string; granularity: string; fields: string[]; segment?: string }) {
    const tz = await accountTimezone();
    const rows: any[] = [];
    let after: string | undefined;
    for (let page = 0; page < 20; page++) {
        const params = new URLSearchParams();
        params.set("aggregation_level", options.level);
        params.set("time_granularity", options.granularity);
        params.append("time_ranges[]", JSON.stringify({ type: "unix_range", start: midnight(startISO, tz), end: midnight(nextDay(endISO), tz) }));
        if (options.segment) params.append("segments[]", options.segment);
        for (const f of options.fields) params.append("fields[]", f);
        params.set("limit", "500");
        if (after) params.set("after", after);
        const data = await get("/ad_account/insights", params);
        rows.push(...(data.data ?? []));
        if (!data.has_more || !data.last_id) break;
        after = data.last_id;
    }
    return rows;
}

const n = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v) || 0);

/* ---------- countries ---------- */

const COUNTRY_NAMES: Record<string, string> = {
    germany: "DE", deutschland: "DE", duitsland: "DE",
    netherlands: "NL", "the netherlands": "NL", nederland: "NL",
    belgium: "BE", belgië: "BE", belgie: "BE",
    austria: "AT", switzerland: "CH", luxembourg: "LU",
};

/** The country of a segmented row. The docs do not name the key yet, so the likely ones are tried in turn. */
function countryOf(row: any): string {
    const raw = String(row.country_code ?? row.country ?? row.country_name ?? row.country_id ?? row.name ?? "").trim();
    if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
    return COUNTRY_NAMES[raw.toLowerCase()] ?? (raw || "onbekend");
}

export type ChatgptCountry = { code: string; totaal: AdsMetrics };

export type ChatgptReport = {
    totaal: AdsMetrics;
    countries: ChatgptCountry[];
    campagnes: AdsCampaign[];
    /** Conversions per country are not available (for instance no pixel yet): then only delivery per country. */
    countryConversions: boolean;
    errors: string[];
};

const ORDER = ["DE", "NL", "BE"];

/** Everything the ChatGPT Ads page needs for one period. */
export const getChatgptReport = cache(async (startISO: string, endISO: string): Promise<ChatgptReport> => {
    const errors: string[] = [];

    // 1. per campaign; the totals are added up from these rows
    let campagnes: AdsCampaign[] = [];
    try {
        const rows = await insights(startISO, endISO, {
            level: "campaign",
            granularity: "none",
            fields: ["campaign.id", "campaign.name", "campaign.status", "campaign.impressions", "campaign.clicks", "campaign.spend", "campaign.conversions"],
        });
        campagnes = rows.map((r) => ({
            ...metrics(n(r.spend), n(r.clicks), n(r.impressions), n(r.conversions)),
            id: String(r.campaign_id ?? r.id),
            naam: String(r.campaign_name ?? r.campaign_id ?? "Campagne"),
            status: String(r.campaign_status ?? r.status ?? ""),
        }));
    } catch (err) {
        errors.push((err as Error).message);
    }
    const sum = (k: "spend" | "clicks" | "impressions" | "conversions") => campagnes.reduce((s, c) => s + c[k], 0);
    const totaal = metrics(sum("spend"), sum("clicks"), sum("impressions"), sum("conversions"));

    // 2. per country; conversions per country are asked for, and left out if the API refuses them
    let countries: ChatgptCountry[] = [];
    let countryConversions = true;
    const perCountry = async (withConversions: boolean) =>
        insights(startISO, endISO, {
            level: "ad_account",
            granularity: "none",
            segment: "country",
            fields: ["country.name", "country.impressions", "country.clicks", "country.spend", ...(withConversions ? ["country.conversions"] : [])],
        });
    try {
        let rows: any[];
        try {
            rows = await perCountry(true);
        } catch {
            countryConversions = false;
            rows = await perCountry(false);
        }
        const byCode = new Map<string, { spend: number; clicks: number; impressions: number; conversions: number }>();
        for (const r of rows) {
            const code = countryOf(r);
            const t = byCode.get(code) ?? { spend: 0, clicks: 0, impressions: 0, conversions: 0 };
            t.spend += n(r.spend);
            t.clicks += n(r.clicks);
            t.impressions += n(r.impressions);
            t.conversions += n(r.conversions);
            byCode.set(code, t);
        }
        countries = [...byCode.entries()]
            .map(([code, t]) => ({ code, totaal: metrics(t.spend, t.clicks, t.impressions, t.conversions) }))
            .filter((c) => c.totaal.impressions > 0 || c.totaal.spend > 0)
            .sort((a, b) => (ORDER.indexOf(a.code) + 1 || 99) - (ORDER.indexOf(b.code) + 1 || 99) || b.totaal.spend - a.totaal.spend);
    } catch (err) {
        errors.push((err as Error).message);
    }

    return { totaal, countries, campagnes, countryConversions, errors };
});

/* ---------- daily figures for Overzicht, the sparklines and the targets ---------- */

export type ChatgptFigures = { spend: number; conversions: number };

/** The date (yyyy-mm-dd) of a Unix time in the account's time zone. */
const dayIn = (unixSeconds: number, timeZone: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(unixSeconds * 1000));

/**
 * Spend and conversions of a period: in total, per country and per day. Same shape as getMicrosoftDaily.
 * Never throws: when ChatGPT Ads is not set up everything is 0; when a request fails, `errors` says why.
 */
export const getChatgptDaily = cache(
    async (startISO: string, endISO: string): Promise<{ total: ChatgptFigures; perCountry: Record<string, ChatgptFigures>; perDay: Record<string, ChatgptFigures>; errors: string[] }> => {
        const empty = { total: { spend: 0, conversions: 0 }, perCountry: {}, perDay: {}, errors: [] as string[] };
        if (!CHATGPT_CONFIGURED) return empty;

        const errors: string[] = [];
        const total: ChatgptFigures = { spend: 0, conversions: 0 };
        const perDay: Record<string, ChatgptFigures> = {};
        try {
            const tz = await accountTimezone();
            // per campaign per day: the same fields as the campaign report, which the API is known to accept
            const rows = await insights(startISO, endISO, {
                level: "campaign",
                granularity: "daily",
                fields: ["campaign.id", "campaign.spend", "campaign.conversions"],
            });
            for (const r of rows) {
                const day = r.start_time ? dayIn(Number(r.start_time), tz) : String(r.readable_time ?? "").slice(0, 10);
                const d = (perDay[day] ??= { spend: 0, conversions: 0 });
                d.spend += n(r.spend);
                d.conversions += n(r.conversions);
                total.spend += n(r.spend);
                total.conversions += n(r.conversions);
            }
        } catch (err) {
            errors.push((err as Error).message);
        }

        // per country from the report the ChatGPT page uses as well (the same request, cached)
        const report = await getChatgptReport(startISO, endISO);
        const perCountry = Object.fromEntries(report.countries.map((c) => [c.code, { spend: c.totaal.spend, conversions: c.totaal.conversions }]));

        return { total, perCountry, perDay, errors };
    }
);