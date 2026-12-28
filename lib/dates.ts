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

/* ---------- short notation and stepping (date button) ---------- */

const MONTHS_SHORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

/**
 * Short Dutch notation for buttons: "27 dec 2026", "1 – 28 dec 2026", "28 nov – 4 dec 2026",
 * "29 dec 2025 – 4 jan 2026". `withYear = false` leaves the year out when the period does not cross a year.
 */
export function formatRange(start: Date, end: Date, withYear = true) {
    const day = (d: Date) => `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}`;
    const year = withYear ? ` ${end.getUTCFullYear()}` : "";
    if (start.getTime() === end.getTime()) return `${day(end)}${year}`;
    if (start.getUTCFullYear() !== end.getUTCFullYear()) {
        return `${day(start)} ${start.getUTCFullYear()} – ${day(end)} ${end.getUTCFullYear()}`;
    }
    if (start.getUTCMonth() === end.getUTCMonth()) return `${start.getUTCDate()} – ${day(end)}${year}`;
    return `${day(start)} – ${day(end)}${year}`;
}

/** Number of days in a period, both ends included. */
export function periodDays(start: Date, end: Date) {
    return Math.round((end.getTime() - start.getTime()) / DAY) + 1;
}

/**
 * The period before (-1) or after (1) this one, for the arrows next to the date button.
 * Whole months, and a month or year so far (starts on the 1st and runs to yesterday or today), step by whole months:
 * from "Deze maand" one step back is the whole previous month, from "Vorige maand" one step forward is this month so far.
 * Any other period steps by its own length. Never runs past today or before EARLIEST_DATE.
 * Returns null when there is nothing to step to (the arrow is then disabled).
 */
export function shiftPeriod(start: Date, end: Date, direction: -1 | 1, today = todayUTC()): Period | null {
    if (direction === 1 && end >= addDays(today, -1)) return null;

    const lastDayOfEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    const wholeMonths = start.getUTCDate() === 1 && end.getUTCDate() === lastDayOfEnd;
    const soFar = start.getUTCDate() === 1 && end >= addDays(today, -1);

    let s: Date;
    let e: Date;
    if (wholeMonths || soFar) {
        const months =
            (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth() + 1;
        s = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + direction * months, 1));
        e = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + months, 0));
    } else {
        const n = periodDays(start, end);
        s = addDays(start, direction * n);
        e = addDays(end, direction * n);
    }

    if (e > today) e = today;
    if (s > today || e < EARLIEST_DATE) return null;
    if (s < EARLIEST_DATE) s = EARLIEST_DATE;
    return { start: s, end: e };
}

/* ---------- vergelijkingsperiode ---------- */

export type CompareMode = "previous" | "year" | "custom" | "off";

export const COMPARE_LABELS: Record<Exclude<CompareMode, "off">, string> = {
    previous: "Vorige periode",
    year: "Zelfde periode vorig jaar",
    custom: "Aangepaste periode",
};

export function previousPeriod(start: Date, end: Date, today = todayUTC()): Period {
    const lastDayOfEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    const wholeMonths = start.getUTCDate() === 1 && end.getUTCDate() === lastDayOfEnd;

    // the month so far ("Deze maand"): the same days of the previous month, 1–28 dec → 1–28 nov.
    // Only for a period that runs to today, so a custom 1–7 dec still compares with the 7 days before it.
    const monthSoFar =
        start.getUTCDate() === 1 &&
        start.getUTCFullYear() === end.getUTCFullYear() &&
        start.getUTCMonth() === end.getUTCMonth() &&
        end.getUTCDate() > 1 &&
        end.getTime() === today.getTime();
    if (monthSoFar && !wholeMonths) {
        const lastDayOfPrevious = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0)).getUTCDate();
        return {
            start: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1)),
            end: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, Math.min(end.getUTCDate(), lastDayOfPrevious))),
        };
    }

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
export function comparePeriod(start: Date, end: Date, mode: CompareMode, today = todayUTC()): Period | null {
    if (mode === "previous") return previousPeriod(start, end, today);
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

/**
 * `fallbackPreset`: the period when the URL names none (no preset, no dates). The Overzicht page uses "yesterday";
 * without it the default is the previous month.
 */
export function resolvePeriods(params: PeriodParams, now = new Date(), fallbackPreset?: PresetKey) {
    const presetParam = first(params.preset);
    const noPeriodInUrl = !presetParam && !first(params.startDate) && !first(params.endDate);
    const preset = isPreset(presetParam) ? presetParam : noPeriodInUrl && fallbackPreset ? fallbackPreset : null;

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
        const fb = previousPeriod(start, end, todayUTC(now));
        let cs = parseDate(params.compareStart, fb.start);
        let ce = parseDate(params.compareEnd, fb.end);
        if (cs < EARLIEST_DATE) cs = EARLIEST_DATE;
        if (ce < EARLIEST_DATE) ce = EARLIEST_DATE;
        if (cs > ce) [cs, ce] = [ce, cs];
        compare = { start: cs, end: ce };
    } else {
        compare = comparePeriod(start, end, compareMode, todayUTC(now));
    }

    // "Compleet" heeft geen zinvolle vorige periode
    if (preset === "complete") {
        return { start, end, preset, compareMode: "off" as CompareMode, compare: null };
    }

    return { start, end, preset, compareMode, compare };
}

/* ---------- comparisons on the Overzicht page ---------- */

const shortMonthYear = new Intl.DateTimeFormat("nl-NL", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Same day n months earlier; clamps to the last day of a shorter month (31 mrt → 28 feb). */
function sameDayMonthsBack(date: Date, months: number) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + months;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

/**
 * The two comparisons the former Dag, Week and Maand pages had, for the same three periods on Overzicht:
 * - Gisteren: the day before, and the same weekday a year earlier (364 days, so a Tuesday is compared with a Tuesday)
 * - Laatste 7 dagen: the same 7 days a month earlier, and a year earlier
 * - Vorige maand: the month before, and the same month a year earlier ("vs okt 26", "vs nov 25")
 * Other periods return null: they get the comparison chosen with the comparison button.
 */
export function standardComparisons(preset: PresetKey | null, today = todayUTC()): ComparisonPeriod[] | null {
    const yesterday = addDays(today, -1);
    if (preset === "yesterday") {
        const day = (d: Date) => ({ start: d, end: d });
        return [
            { ...day(addDays(yesterday, -1)), label: "vs eergisteren" },
            { ...day(addDays(yesterday, -364)), label: "vs vorig jaar" },
        ];
    }
    if (preset === "last7") {
        const week = (end: Date) => ({ start: addDays(end, -6), end });
        return [
            { ...week(sameDayMonthsBack(yesterday, -1)), label: "vs vorige maand" },
            { ...week(sameDayMonthsBack(yesterday, -12)), label: "vs vorig jaar" },
        ];
    }
    if (preset === "lastMonth") {
        const month = (year: number, index: number) => ({
            start: new Date(Date.UTC(year, index, 1)),
            end: new Date(Date.UTC(year, index + 1, 0)),
        });
        const label = (start: Date) => `vs ${shortMonthYear.format(start).replace(".", "")}`;
        const y = today.getUTCFullYear();
        const m = today.getUTCMonth();
        const before = month(y, m - 2);
        const lastYear = month(y - 1, m - 1);
        return [
            { ...before, label: label(before.start) },
            { ...lastYear, label: label(lastYear.start) },
        ];
    }
    return null;
}

/** How a single comparison reads on the cards. */
const CARD_COMPARE_LABELS: Record<Exclude<CompareMode, "off">, string> = {
    previous: "vs vorige periode",
    year: "vs vorig jaar",
    custom: "vs vergelijkingsperiode",
};

/**
 * The comparisons for the Overzicht page: the two standard ones for Gisteren, Laatste 7 dagen and Vorige maand
 * (as long as the comparison button is on its default), otherwise the one chosen with the comparison button.
 */
export function overviewComparisons(
    period: { preset: PresetKey | null; compareMode: CompareMode; compare: Period | null },
    today = todayUTC(),
): ComparisonPeriod[] {
    const standard = period.compareMode === "previous" ? standardComparisons(period.preset, today) : null;
    if (standard) return standard;
    if (!period.compare || period.compareMode === "off") return [];
    return [{ ...period.compare, label: CARD_COMPARE_LABELS[period.compareMode] }];
}

/** Schuift de startdatum op naar `min`. Geeft null als de hele periode vóór `min` ligt. */
export function clampPeriod(start: Date, end: Date, min: Date): Period | null {
    const s = start < min ? min : start;
    return s > end ? null : { start: s, end };
}