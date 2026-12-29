import { cache } from "react";
import { serviceAccount } from "@/lib/google/google-auth";
import { DAY, addDays } from "@/lib/dates";

/**
 * Monthly targets and budgets from the tab "Doelen" in the cost Sheet (KOSTEN_SHEET_ID).
 *
 *   Maand    | Kanaal     | Budget | Leads | Afspraken | Max kosten per afspraak
 *   2027-01  | Meta       | 30000  | 250   | 60        | 600
 *   2027-01  | Google Ads | 20000  | 70    | 20        | 900
 *
 * Column order does not matter, headers are matched by name. Empty cells mean "no target".
 * A period that is not a whole month gets the share of its days (10 days of a 31-day month = 10/31).
 */
const SHEET_ID = process.env.KOSTEN_SHEET_ID;
const TAB = process.env.DOELEN_SHEET_TAB ?? "Doelen";
const auth = serviceAccount(["https://www.googleapis.com/auth/spreadsheets.readonly"]);

export type TargetChannel = "meta" | "googleAds" | "microsoft" | "chatgpt";

export type Targets = {
    budget?: number;
    leads?: number;
    appointments?: number;
    maxCostPerAppointment?: number;
};

type Row = Targets & { year: number; month: number; channel: TargetChannel };

const MONTHS: Record<string, number> = {
    jan: 1, januari: 1, januar: 1, feb: 2, februari: 2, februar: 2, mrt: 3, maart: 3, mär: 3, märz: 3, maerz: 3,
    apr: 4, april: 4, mei: 5, mai: 5, jun: 6, juni: 6, jul: 7, juli: 7, aug: 8, augustus: 8, august: 8,
    sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, dec: 12, december: 12, dez: 12, dezember: 12,
};

/** "2027-01", "2027-01-01", "jan 2027", "januar 2027" or a Sheets date number → year and month. */
function parseMonth(value: unknown): { year: number; month: number } | null {
    if (typeof value === "number") {
        // Sheets date: days since 30-12-1899
        const d = new Date(Date.UTC(1899, 11, 30) + value * DAY);
        return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
    }
    const text = String(value ?? "").trim().toLowerCase();
    let m = text.match(/^(\d{4})-(\d{1,2})/);
    if (m) return { year: +m[1], month: +m[2] };
    m = text.match(/^(\d{1,2})[-/](\d{4})$/);
    if (m) return { year: +m[2], month: +m[1] };
    m = text.match(/^([a-zäë.]+)\s+(\d{4})$/);
    if (m && MONTHS[m[1].replace(".", "")]) return { year: +m[2], month: MONTHS[m[1].replace(".", "")] };
    return null;
}

function parseChannel(value: unknown): TargetChannel | null {
    const text = String(value ?? "").toLowerCase();
    if (text.includes("meta") || text.includes("facebook")) return "meta";
    if (text.includes("microsoft") || text.includes("bing")) return "microsoft";
    if (text.includes("chatgpt") || text.includes("openai")) return "chatgpt";
    if (text.includes("google")) return "googleAds";
    return null;
}

function parseNumber(value: unknown): number | undefined {
    if (typeof value === "number") return value;
    const text = String(value ?? "").replace(/[€\s.]/g, "").replace(",", ".");
    return text === "" || Number.isNaN(Number(text)) ? undefined : Number(text);
}

/** All target rows from the Sheet. Missing tab → empty list, so the dashboard keeps working. */
export const getTargetRows = cache(async (): Promise<{ rows: Row[]; error?: string }> => {
    if (!SHEET_ID) return { rows: [], error: "KOSTEN_SHEET_ID ontbreekt." };
    const { token } = await auth.getAccessToken();
    const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(TAB)}?valueRenderOption=UNFORMATTED_VALUE`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    );
    if (!res.ok) return { rows: [], error: `Tabblad "${TAB}" niet gevonden in de Google Sheet.` };

    const values: unknown[][] = (await res.json()).values ?? [];
    const [header = [], ...lines] = values;
    const col = (...names: string[]) =>
        header.findIndex((h) => names.some((n) => String(h).toLowerCase().includes(n)));
    const c = {
        month: col("maand", "monat", "month"),
        channel: col("kanaal", "kanal", "channel"),
        budget: col("budget"),
        leads: col("lead"),
        appointments: col("afspra", "termin"),
        maxCpa: col("max", "kosten per afspraak"),
    };

    const rows: Row[] = [];
    for (const line of lines) {
        const month = parseMonth(line[c.month]);
        const channel = parseChannel(line[c.channel]);
        if (!month || !channel) continue;
        rows.push({
            ...month,
            channel,
            budget: c.budget >= 0 ? parseNumber(line[c.budget]) : undefined,
            leads: c.leads >= 0 ? parseNumber(line[c.leads]) : undefined,
            appointments: c.appointments >= 0 ? parseNumber(line[c.appointments]) : undefined,
            maxCostPerAppointment: c.maxCpa >= 0 ? parseNumber(line[c.maxCpa]) : undefined,
        });
    }
    return { rows };
});

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * Targets for any period: the share of each month's targets by the number of its days in the period.
 * Max cost per appointment is a rate, not a total: weighted by days instead of added up.
 * `missingMonths` lists months in the period without any target row.
 */
export function targetsFor(rows: Row[], start: Date, end: Date, channel: TargetChannel) {
    const sums: Targets = {};
    let cpaWeighted = 0;
    let cpaDays = 0;
    const missingMonths: string[] = [];

    for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d <= end;) {
        const year = d.getUTCFullYear();
        const month = d.getUTCMonth() + 1;
        const monthStart = d;
        const monthEnd = new Date(Date.UTC(year, month, 0));
        const from = start > monthStart ? start : monthStart;
        const to = end < monthEnd ? end : monthEnd;
        const days = Math.round((to.getTime() - from.getTime()) / DAY) + 1;
        const share = days / daysInMonth(year, month);

        const row = rows.find((r) => r.year === year && r.month === month && r.channel === channel);
        if (!row) missingMonths.push(`${String(month).padStart(2, "0")}-${year}`);
        for (const key of ["budget", "leads", "appointments"] as const) {
            if (row?.[key] !== undefined) sums[key] = (sums[key] ?? 0) + row[key]! * share;
        }
        if (row?.maxCostPerAppointment !== undefined) {
            cpaWeighted += row.maxCostPerAppointment * days;
            cpaDays += days;
        }
        d = addDays(monthEnd, 1);
    }
    if (cpaDays) sums.maxCostPerAppointment = cpaWeighted / cpaDays;
    return { targets: sums, missingMonths };
}

/** All channels added up; the max cost per appointment of the total follows from budget ÷ appointments. */
export function totalTargets(...list: Targets[]): Targets {
    const add = (key: "budget" | "leads" | "appointments") =>
        list.some((t) => t[key] !== undefined) ? list.reduce((sum, t) => sum + (t[key] ?? 0), 0) : undefined;
    const budget = add("budget");
    const appointments = add("appointments");
    return {
        budget,
        leads: add("leads"),
        appointments,
        maxCostPerAppointment: budget && appointments ? budget / appointments : undefined,
    };
}