// lib/dates.ts
// Pure datumfuncties: werken zowel op de server als in de browser.
// Alle datums zijn UTC-middernacht, zodat er geen dag verschuift door tijdzones.

export const DAY = 86_400_000;

/** Eerste datum waarop het dashboard data toont. Eerder kiezen kan niet. */
export const EARLIEST_DATE = new Date(Date.UTC(2023, 0, 1));

/** A period to compare against, with the label shown on the cards (e.g. "vs okt 26"). */
export type ComparisonPeriod = Period & { label: string };

export type Period = { start: Date; end: Date };
type ParamValue = string | string[] | undefined;

const first = (v: ParamValue) => (Array.isArray(v) ? v[0] : v);

/* ---------- omzetten ---------- */

export function toISO(d: Date) {
    return d.toISOString().slice(0, 10); // 2026-11-23
}

export function fromISO(s: string) {
    return new Date(`${s}T00:00:00Z`);
}

export function toNL(d: Date) {
    const [y, m, dd] = toISO(d).split("-");
    return `${dd}-${m}-${y}`; // 23-11-2026
}

export function fromNL(s: string): Date | null {
    const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(s.trim());
    if (!m) return null;
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    const d = fromISO(iso);
    // vangt ook 31-02-2026 af
    return isNaN(d.getTime()) || toISO(d) !== iso ? null : d;
}

export function addDays(d: Date, n: number) {
    return new Date(d.getTime() + n * DAY);
}

/** Vandaag volgens de lokale klok, als UTC-middernacht. */
export function todayUTC(now = new Date()) {
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function parseDate(value: ParamValue, fallback: Date): Date {
    const raw = first(value);
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fallback;
    const date = fromISO(raw);
    return isNaN(date.getTime()) ? fallback : date;
}

/* ---------- vaste periodes ---------- */

export const PRESETS = {
    complete: {
        label: "Compleet",
        range: (t: Date): [Date, Date] => [EARLIEST_DATE, t],
    },
    today: { label: "Vandaag", range: (t: Date): [Date, Date] => [t, t] },
    yesterday: { label: "Gisteren", range: (t: Date): [Date, Date] => [addDays(t, -1), addDays(t, -1)] },
    last7: { label: "Laatste 7 dagen", range: (t: Date): [Date, Date] => [addDays(t, -7), addDays(t, -1)] },
    last30: { label: "Laatste 30 dagen", range: (t: Date): [Date, Date] => [addDays(t, -30), addDays(t, -1)] },
    thisMonth: {
        label: "Deze maand",
        range: (t: Date): [Date, Date] => [new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1)), t],
    },
    lastMonth: {
        label: "Vorige maand",
        range: (t: Date): [Date, Date] => [
            new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1)),
            new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 0)),
        ],
    },
    thisYear: {
        label: "Dit jaar",
        range: (t: Date): [Date, Date] => [new Date(Date.UTC(t.getUTCFullYear(), 0, 1)), t],
    },
    lastYear: {
        label: "Vorig jaar",
        range: (t: Date): [Date, Date] => [
            new Date(Date.UTC(t.getUTCFullYear() - 1, 0, 1)),
            new Date(Date.UTC(t.getUTCFullYear() - 1, 11, 31)),
        ],
    },
} as const;

export type PresetKey = keyof typeof PRESETS;

export function isPreset(v: string | undefined): v is PresetKey {
    return !!v && v in PRESETS;
}

export function defaultPeriod(now = new Date()): Period {
    const [start, end] = PRESETS.lastMonth.range(todayUTC(now));
    return { start, end };
}

/* ---------- vergelijkingsperiode ---------- */

export type CompareMode = "previous" | "year" | "custom" | "off";

export const COMPARE_LABELS: Record<Exclude<CompareMode, "off">, string> = {
    previous: "Vorige periode",
    year: "Zelfde periode vorig jaar",
    custom: "Aangepaste periode",
};

export function previousPeriod(start: Date, end: Date): Period {
    const lastDayOfEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    const wholeMonths = start.getUTCDate() === 1 && end.getUTCDate() === lastDayOfEnd;

    if (wholeMonths) {
        // same number of calendar months directly before: nov → okt, q3 → q2
        const months =
            (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth() + 1;
        return {
            start: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - months, 1)),
            end: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0)),
        };
    }

    const length = end.getTime() - start.getTime();
    const prevEnd = addDays(start, -1);
    return { start: new Date(prevEnd.getTime() - length), end: prevEnd };
}

function minusYear(d: Date) {
    return new Date(Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate()));
}

/** Berekent de vergelijkingsperiode voor "previous" en "year". */
export function comparePeriod(start: Date, end: Date, mode: CompareMode): Period | null {
    if (mode === "previous") return previousPeriod(start, end);
    if (mode === "year") return { start: minusYear(start), end: minusYear(end) };
    return null;
}

/* ---------- alles uit de URL halen (server) ---------- */

export type PeriodParams = {
    startDate?: string | string[];
    endDate?: string | string[];
    preset?: string | string[];
    compare?: string | string[];
    compareStart?: string | string[];
    compareEnd?: string | string[];
};

export function resolvePeriods(params: PeriodParams, now = new Date()) {
    const presetParam = first(params.preset);
    const preset = isPreset(presetParam) ? presetParam : null;

    let start: Date;
    let end: Date;
    if (preset) {
        [start, end] = PRESETS[preset].range(todayUTC(now));
    } else {
        const fallback = defaultPeriod(now);
        start = parseDate(params.startDate, fallback.start);
        end = parseDate(params.endDate, fallback.end);
    }
    if (start < EARLIEST_DATE) start = EARLIEST_DATE;
    if (end < EARLIEST_DATE) end = EARLIEST_DATE;
    if (start > end) [start, end] = [end, start];

    const modeParam = first(params.compare);
    const compareMode: CompareMode =
        modeParam === "year" || modeParam === "custom" || modeParam === "off" ? modeParam : "previous";

    let compare: Period | null = null;
    if (compareMode === "custom") {
        const fb = previousPeriod(start, end);
        let cs = parseDate(params.compareStart, fb.start);
        let ce = parseDate(params.compareEnd, fb.end);
        if (cs < EARLIEST_DATE) cs = EARLIEST_DATE;
        if (ce < EARLIEST_DATE) ce = EARLIEST_DATE;
        if (cs > ce) [cs, ce] = [ce, cs];
        compare = { start: cs, end: ce };
    } else {
        compare = comparePeriod(start, end, compareMode);
    }

    // "Compleet" heeft geen zinvolle vorige periode
    if (preset === "complete") {
        return { start, end, preset, compareMode: "off" as CompareMode, compare: null };
    }

    return { start, end, preset, compareMode, compare };
}

/** Schuift de startdatum op naar `min`. Geeft null als de hele periode vóór `min` ligt. */
export function clampPeriod(start: Date, end: Date, min: Date): Period | null {
    const s = start < min ? min : start;
    return s > end ? null : { start: s, end };
}
