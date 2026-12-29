import { addDays, DAY, todayUTC } from "@/lib/dates";
import { getFreshness, type Freshness } from "@/lib/metrics/freshness";

export type StatusLevel = "good" | "warning" | "bad";
export type StatusItem = { source: string; level: StatusLevel; text: string };
export type DataStatus = { level: StatusLevel; items: StatusItem[]; checkedAt: string };

/**
 * How up to date a source is: the one place where the limits live.
 * Used by the cards under "Is alles bijgewerkt?" on Datakwaliteit (`status`) and by the status button
 * in the tab bar (`short`, shown in its tooltip).
 */
export type Judgement = { level: StatusLevel; status: string; short: string };

const UNREACHABLE: Judgement = { level: "bad", status: "Fout bij ophalen", short: "niet bereikbaar" };

/** Daily sources (Meta, Google Ads, Microsoft, ChatGPT Ads, GA4): up to date when yesterday has data. */
export function judgeDay(f: Extract<Freshness, { kind: "day" }>): Judgement {
    if (f.error) return UNREACHABLE;
    const yesterday = addDays(todayUTC(), -1);
    const behind = f.latest ? Math.round((yesterday.getTime() - f.latest.getTime()) / DAY) : null;
    if (behind === 0) return { level: "good", status: "Bijgewerkt t/m gisteren", short: "bijgewerkt t/m gisteren" };
    if (behind === 1) return { level: "warning", status: "Eén dag achter", short: "één dag achter" };
    return { level: "bad", status: "Loopt achter", short: f.latest ? `${behind} dagen achter` : "geen data in 3 dagen" };
}

/** HubSpot: up to date when the newest lead is less than a day old. */
export function judgeHubspot(f: Extract<Freshness, { kind: "moment" }>, now = Date.now()): Judgement {
    if (f.error) return UNREACHABLE;
    const hours = f.latest ? (now - f.latest.getTime()) / 3_600_000 : Infinity;
    if (hours <= 24) return { level: "good", status: "Leads komen binnen", short: "leads komen binnen" };
    if (hours <= 72) return { level: "warning", status: "Rustig (weekend?)", short: "1 tot 3 dagen geen lead" };
    return { level: "bad", status: "Al dagen geen lead", short: "al dagen geen lead" };
}

/** Cost overview (Sheet): up to date when the previous month is filled in. */
export function judgeCosts(f: Extract<Freshness, { kind: "month" }>): Judgement {
    if (f.error) return UNREACHABLE;
    const now = todayUTC();
    const lastFull = { jaar: now.getUTCFullYear(), maand: now.getUTCMonth() }; // previous month (maand 0 = dec. vorig jaar)
    if (lastFull.maand === 0) Object.assign(lastFull, { jaar: lastFull.jaar - 1, maand: 12 });
    const behind = f.month ? (lastFull.jaar - f.month.jaar) * 12 + (lastFull.maand - f.month.maand) : 99;
    if (behind <= 0) return { level: "good", status: "Vorige maand ingevuld", short: "vorige maand ingevuld" };
    const text = `${behind} ${behind === 1 ? "maand" : "maanden"} achter`;
    return { level: behind === 1 ? "warning" : "bad", status: text, short: text };
}

const WEIGHT: Record<StatusLevel, number> = { good: 0, warning: 1, bad: 2 };

/** All sources as one status for the button in the tab bar. Only freshness counts: the other checks depend on the period. */
export async function getDataStatus(): Promise<DataStatus> {
    const f = await getFreshness();
    const judged: [string, Judgement | null][] = [
        ["Meta", f.meta.kind === "day" ? judgeDay(f.meta) : null],
        ["Google Ads", f.googleAds.kind === "day" ? judgeDay(f.googleAds) : null],
        ["Microsoft", f.microsoft.kind === "day" ? judgeDay(f.microsoft) : null],
        ["ChatGPT Ads", f.chatgpt?.kind === "day" ? judgeDay(f.chatgpt) : null],
        ["GA4", f.ga4.kind === "day" ? judgeDay(f.ga4) : null],
        ["HubSpot", f.hubspot.kind === "moment" ? judgeHubspot(f.hubspot) : null],
        ["Kostenoverzicht", f.costs.kind === "month" ? judgeCosts(f.costs) : null],
    ];
    const items = judged
        .filter((entry): entry is [string, Judgement] => !!entry[1] && entry[1].level !== "good")
        .map(([source, j]) => ({ source, level: j.level, text: j.short }))
        .sort((a, b) => WEIGHT[b.level] - WEIGHT[a.level]);
    return { level: items[0]?.level ?? "good", items, checkedAt: new Date().toISOString() };
}