import { cache } from "react";
import { unzipSync, strFromU8 } from "fflate";
import { metrics, type AdsAccount, type Verdeling } from "@/lib/google/google-ads";

/**
 * Microsoft Advertising (Bing) via the Reporting API v13 (REST).
 * A report is asynchronous: submit → poll until ready → download a ZIP with a CSV inside.
 *
 * Env:
 *   MSADS_CLIENT_ID, MSADS_TENANT_ID, MSADS_REFRESH_TOKEN, MSADS_DEVELOPER_TOKEN, MSADS_CUSTOMER_ID
 *   MSADS_CLIENT_SECRET  (only if the Entra app is a "Web" app with a secret)
 *   MSADS_ACCOUNTS       account-id:COUNTRY, comma-separated, e.g. "187654321:DE,187654322:NL"
 */
const REPORTING = "https://reporting.api.bingads.microsoft.com/Reporting/v13/GenerateReport";
const TIME_ZONE = "AmsterdamBerlinBernRomeStockholmVienna";

export const MS_ACCOUNTS = (process.env.MSADS_ACCOUNTS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
        const [id, land] = s.split(":").map((x) => x.trim());
        return { id, land: land ? land.toUpperCase() : null };
    });

/* ---------- sign-in ---------- */

let token: { value: string; expires: number } | null = null;
let pending: Promise<string> | null = null;

/**
 * A fresh access token from the refresh token (valid ~1 hour, kept in memory until 5 minutes before).
 * Requests that need a token at the same moment share one sign-in instead of each signing in separately.
 */
async function accessToken(): Promise<string> {
    if (token && token.expires > Date.now() + 5 * 60_000) return token.value;
    pending ??= signIn().finally(() => {
        pending = null;
    });
    return pending;
}

async function signIn(): Promise<string> {
    const body = new URLSearchParams({
        client_id: process.env.MSADS_CLIENT_ID!,
        grant_type: "refresh_token",
        refresh_token: process.env.MSADS_REFRESH_TOKEN!,
        scope: "https://ads.microsoft.com/msads.manage offline_access",
    });
    if (process.env.MSADS_CLIENT_SECRET) body.set("client_secret", process.env.MSADS_CLIENT_SECRET);

    const res = await fetch(`https://login.microsoftonline.com/${process.env.MSADS_TENANT_ID ?? "common"}/oauth2/v2.0/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Microsoft-aanmelding mislukt (${res.status}): ${await res.text()}`);
    const data = await res.json();
    token = { value: data.access_token, expires: Date.now() + Number(data.expires_in ?? 3600) * 1000 };
    return token.value;
}

/* ---------- reports ---------- */

const day = (d: Date) => ({ Day: d.getUTCDate(), Month: d.getUTCMonth() + 1, Year: d.getUTCFullYear() });

/** Microsoft can end an access token before its expiry time (error 109 "AuthenticationTokenExpired"). */
const isExpiredToken = (status: number, text: string) =>
    status === 401 && /AuthenticationTokenExpired|"Code":\s*109\b/.test(text);

async function call(path: string, accountId: string, body: object, retried = false): Promise<any> {
    const res = await fetch(`${REPORTING}/${path}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${await accessToken()}`,
            DeveloperToken: process.env.MSADS_DEVELOPER_TOKEN!,
            CustomerId: process.env.MSADS_CUSTOMER_ID!,
            CustomerAccountId: accountId,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
    });
    const text = await res.text();
    if (!retried && isExpiredToken(res.status, text)) {
        // forget the token kept in memory, sign in again and try this request once more
        token = null;
        return call(path, accountId, body, true);
    }
    if (!res.ok) throw new Error(`Microsoft Ads fout ${res.status}: ${text.slice(0, 300)}`);
    return JSON.parse(text);
}

/** CSV → rows of { column: value }. Handles quoted fields with commas and "" inside. */
function parseCsv(text: string): Record<string, string>[] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') (field += '"'), i++;
            else if (ch === '"') quoted = false;
            else field += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") row.push(field), (field = "");
        else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i++;
            row.push(field), rows.push(row), (row = []), (field = "");
        } else field += ch;
    }
    if (field || row.length) row.push(field), rows.push(row);

    const [header, ...data] = rows.filter((r) => r.some((c) => c !== ""));
    if (!header) return [];
    return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

/** "1,234.50" / "5.2%" / "--" → number. */
const num = (v: string | undefined) => {
    const n = Number(String(v ?? "").replace(/[,%\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
};

/**
 * Run one report for one account and return its rows.
 * Polls once a second for at most 60 seconds; no data in the period gives an empty list.
 */
async function runReport(
    accountId: string,
    type: string,
    columns: string[],
    start: Date,
    end: Date,
    aggregation: "Summary" | "Daily" = "Summary"
) {
    const { ReportRequestId } = await call("Submit", accountId, {
        ReportRequest: {
            Type: type,
            Format: "Csv",
            FormatVersion: "2.0",
            ExcludeReportHeader: true,
            ExcludeReportFooter: true,
            ExcludeColumnHeaders: false,
            ReturnOnlyCompleteData: false,
            ReportName: `Dashboard ${type}`,
            Aggregation: aggregation,
            Columns: columns,
            Scope: { AccountIds: [Number(accountId)] },
            Time: { CustomDateRangeStart: day(start), CustomDateRangeEnd: day(end), ReportTimeZone: TIME_ZONE },
        },
    });

    for (let i = 0; i < 60; i++) {
        const { ReportRequestStatus: status } = await call("Poll", accountId, { ReportRequestId });
        if (status?.Status === "Success") {
            if (!status.ReportDownloadUrl) return []; // no data in this period
            const zip = new Uint8Array(await (await fetch(status.ReportDownloadUrl, { cache: "no-store" })).arrayBuffer());
            const [file] = Object.values(unzipSync(zip));
            return file ? parseCsv(strFromU8(file).replace(/^\uFEFF/, "")) : [];
        }
        if (status?.Status === "Error") throw new Error(`Microsoft Ads rapport mislukt (${type})`);
        await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error(`Microsoft Ads rapport duurde te lang (${type})`);
}

const PERFORMANCE = ["Impressions", "Clicks", "Spend", "Conversions"];
const DEVICES: Record<string, string> = { Computer: "Desktop", Smartphone: "Mobiel", Tablet: "Tablet" };

function groupSum(rows: Record<string, string>[], key: (r: Record<string, string>) => string): Verdeling {
    const sums = new Map<string, number>();
    for (const r of rows) sums.set(key(r), (sums.get(key(r)) ?? 0) + num(r.Conversions));
    return [...sums.entries()].map(([naam, conversies]) => ({ naam, conversies })).sort((a, b) => b.conversies - a.conversies);
}

/**
 * Totals, campaigns and conversions per device per account, in the same shape as Google Ads,
 * so the page can use the same components. An account that fails gets `fout` instead of breaking the page.
 */
export const getMicrosoftAccounts = cache(async (start: Date, end: Date): Promise<AdsAccount[]> =>
    Promise.all(
        MS_ACCOUNTS.map(async ({ id, land }): Promise<AdsAccount> => {
            try {
                if (!/^\d+$/.test(id)) {
                    throw new Error(
                        `"${id}" is geen account-ID. Gebruik het getal achter "aid=" in de adresbalk van Microsoft Advertising, niet het accountnummer (zoals K145003ZGK).`
                    );
                }
                const [accountRows, campaignRows] = await Promise.all([
                    runReport(id, "AccountPerformanceReportRequest", ["AccountName", "AccountId", "DeviceType", ...PERFORMANCE], start, end),
                    runReport(id, "CampaignPerformanceReportRequest", ["CampaignId", "CampaignName", "CampaignStatus", ...PERFORMANCE], start, end),
                ]);
                const sum = (key: string) => accountRows.reduce((s, r) => s + num(r[key]), 0);
                if (accountRows.length === 0 && campaignRows.length === 0) {
                    // Microsoft answers "no data" instead of an error when the ID is not an account of this customer
                    console.warn(`Microsoft Ads: geen gegevens voor account ${id} in deze periode. Klopt het account-ID?`);
                }
                return {
                    id,
                    naam: accountRows[0]?.AccountName || `Microsoft ${land ?? id}`,
                    land,
                    totaal: metrics(sum("Spend"), sum("Clicks"), sum("Impressions"), sum("Conversions")),
                    campagnes: campaignRows
                        .map((r) => ({
                            ...metrics(num(r.Spend), num(r.Clicks), num(r.Impressions), num(r.Conversions)),
                            id: r.CampaignId,
                            naam: r.CampaignName,
                            status: r.CampaignStatus,
                        }))
                        .sort((a, b) => b.spend - a.spend),
                    perActie: [],
                    perApparaat: groupSum(accountRows, (r) => DEVICES[r.DeviceType] ?? r.DeviceType ?? "Overig"),
                };
            } catch (err) {
                return { id, naam: `Microsoft ${land ?? id}`, land, totaal: metrics(0, 0, 0, 0), campagnes: [], perActie: [], perApparaat: [], fout: String(err) };
            }
        })
    )
);

/* ---------- light figures for the overview ---------- */

export type MicrosoftFigures = { spend: number; clicks: number; impressions: number; conversions: number };

const zero = (): MicrosoftFigures => ({ spend: 0, clicks: 0, impressions: 0, conversions: 0 });

/**
 * Spend, clicks and conversions per country and per day, for the overview, the sparklines and the targets.
 * One small daily report per account; the country is the one in MSADS_ACCOUNTS.
 * Never throws: a failing account is listed in `errors`, so the overview keeps working.
 */
export const getMicrosoftDaily = cache(async (startISO: string, endISO: string) => {
    const perCountry: Record<string, MicrosoftFigures> = {};
    const perDay: Record<string, MicrosoftFigures> = {};
    const errors: string[] = [];
    const start = new Date(`${startISO}T00:00:00Z`);
    const end = new Date(`${endISO}T00:00:00Z`);

    await Promise.all(
        MS_ACCOUNTS.map(async ({ id, land }) => {
            try {
                if (!/^\d+$/.test(id)) throw new Error(`"${id}" is geen account-ID (gebruik het getal achter "aid=")`);
                const rows = await runReport(id, "AccountPerformanceReportRequest", ["TimePeriod", "AccountId", ...PERFORMANCE], start, end, "Daily");
                for (const r of rows) {
                    const add = (into: MicrosoftFigures) => {
                        into.spend += num(r.Spend);
                        into.clicks += num(r.Clicks);
                        into.impressions += num(r.Impressions);
                        into.conversions += num(r.Conversions);
                    };
                    add((perCountry[land ?? "onbekend"] ??= zero()));
                    add((perDay[String(r.TimePeriod).slice(0, 10)] ??= zero()));
                }
            } catch (err) {
                errors.push(`Microsoft-account ${id}: ${(err as Error).message.slice(0, 160)}`);
            }
        })
    );

    const total = Object.values(perCountry).reduce((t, f) => {
        t.spend += f.spend;
        t.clicks += f.clicks;
        t.impressions += f.impressions;
        t.conversions += f.conversions;
        return t;
    }, zero());
    return { total, perCountry, perDay, errors };
});

/* ---------- ads ---------- */

export type MicrosoftAd = {
    id: string;
    account: string;
    country: string | null;
    campaign: string;
    adGroup: string;
    type: string;
    status: string;
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
    headlines: string[];
    descriptions: string[];
    url?: string;
};

/** All ads with impressions in the period, with their texts for a search-result preview. */
export const getMicrosoftAds = cache(async (start: Date, end: Date): Promise<{ ads: MicrosoftAd[]; errors: string[] }> => {
    const ads: MicrosoftAd[] = [];
    const errors: string[] = [];
    await Promise.all(
        MS_ACCOUNTS.map(async ({ id, land }) => {
            try {
                const rows = await runReport(
                    id,
                    "AdPerformanceReportRequest",
                    ["AdId", "AdGroupName", "CampaignName", "AdType", "AdStatus", "AdTitle", "TitlePart1", "TitlePart2", "TitlePart3",
                        "Headline", "AdDescription", "AdDescription2", "FinalUrl", ...PERFORMANCE],
                    start,
                    end
                );
                for (const r of rows) {
                    if (num(r.Impressions) === 0) continue;
                    const titles = [r.TitlePart1, r.TitlePart2, r.TitlePart3].filter(Boolean);
                    ads.push({
                        id: r.AdId,
                        account: id,
                        country: land,
                        campaign: r.CampaignName,
                        adGroup: r.AdGroupName,
                        type: r.AdType,
                        status: r.AdStatus,
                        spend: num(r.Spend),
                        impressions: num(r.Impressions),
                        clicks: num(r.Clicks),
                        conversions: num(r.Conversions),
                        headlines: titles.length ? titles : [r.AdTitle || r.Headline].filter(Boolean),
                        descriptions: [r.AdDescription, r.AdDescription2].filter(Boolean),
                        url: r.FinalUrl?.split(";")[0] || undefined,
                    });
                }
            } catch (err) {
                errors.push(`Account ${id}: ${(err as Error).message.slice(0, 160)}`);
            }
        })
    );
    return { ads, errors };
});