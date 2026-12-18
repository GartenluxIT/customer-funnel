import { cache } from "react";
import { DAY, addDays, toISO, type Period } from "@/lib/dates";
import { getShowroomVisitorCount } from "@/lib/hubspot";
import { getGoogleAdsSpend } from "@/lib/google-ads";
import { getMetaPerCountry, landen } from "@/lib/meta";
import { getGoogleLeadTotals } from "@/lib/kerncijfers";

/** The figures the summary row needs, for one slice of the period. */
export type TrendFigures = {
    metaLeads: number;
    googleAdsLeads: number;
    showroombezoekers: number;
    onlineSpend: number;
};

export type TrendPoint = Period & { days: number; figures: TrendFigures };

/** At most this many points per line: enough to see a trend, few enough to keep the API calls down. */
const MAX_POINTS = 12;
/** Slices fetched at the same time, to stay within the HubSpot and GA4 limits. */
const PARALLEL = 3;

/**
 * Split a period into equal slices: per day up to two weeks, otherwise longer slices,
 * e.g. a month becomes 5 slices of a week, a year 12 slices of a month.
 */
export function splitPeriod(start: Date, end: Date): Period[] {
    const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
    const count = days <= 14 ? days : Math.min(MAX_POINTS, Math.ceil(days / 7));
    const size = Math.ceil(days / count);

    const slices: Period[] = [];
    for (let from = start; from <= end; from = addDays(from, size)) {
        const to = addDays(from, size - 1);
        slices.push({ start: from, end: to > end ? end : to });
    }
    return slices;
}

/** Only the four sources the summary needs (not all HubSpot leads), so a slice is cheap. */
async function figuresFor(start: Date, end: Date): Promise<TrendFigures> {
    const [showroom, meta, google, googleAdsSpend] = await Promise.all([
        getShowroomVisitorCount(toISO(start), toISO(end)),
        getMetaPerCountry(start, end),
        getGoogleLeadTotals(start, end),
        getGoogleAdsSpend(start, end),
    ]);
    const metaLeads = landen.reduce((sum, land) => sum + meta[land.code].leads, 0);
    const metaSpend = landen.reduce((sum, land) => sum + meta[land.code].spend, 0);
    return { metaLeads, googleAdsLeads: google.ads, showroombezoekers: showroom, onlineSpend: metaSpend + googleAdsSpend };
}

/**
 * The summary figures per slice of the period, for the sparklines.
 * Wrapped in React `cache`: the four cards share one fetch. Takes ISO strings so the cache key is stable.
 */
export const getTrend = cache(async (startISO: string, endISO: string): Promise<TrendPoint[]> => {
    const slices = splitPeriod(new Date(`${startISO}T00:00:00Z`), new Date(`${endISO}T00:00:00Z`));
    const points: TrendPoint[] = [];

    for (let i = 0; i < slices.length; i += PARALLEL) {
        const batch = slices.slice(i, i + PARALLEL);
        const figures = await Promise.all(batch.map((s) => figuresFor(s.start, s.end)));
        batch.forEach((s, j) =>
            points.push({ ...s, days: Math.round((s.end.getTime() - s.start.getTime()) / DAY) + 1, figures: figures[j] })
        );
    }
    return points;
});