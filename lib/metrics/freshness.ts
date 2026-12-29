import { addDays, todayUTC, toISO } from "@/lib/dates";
import { getMetaPerCountry, landen } from "@/lib/meta/meta";
import { getGoogleAdsSpendPerCountry } from "@/lib/google/google-ads";
import { getGoogleAdsLeadsByCountry } from "@/lib/metrics/kerncijfers";
import { getLatestLeadDate } from "@/lib/hubspot/hubspot-funnel";
import { getKostenData, laatsteMaand } from "@/lib/sheet/marketingkosten";
import { getMicrosoftDaily } from "@/lib/microsoft/microsoft-ads";
import { CHATGPT_CONFIGURED, getChatgptDaily } from "@/lib/chatgpt/chatgpt-ads";

/**
 * How up to date every source is. Each check is cheap (one day, one query) and
 * never breaks the page: a failing source comes back with `error`.
 */
export type Freshness =
    | { kind: "day"; latest: Date | null; error?: string } // last day with data, of the last three
    | { kind: "moment"; latest: Date | null; error?: string } // newest lead in HubSpot
    | { kind: "month"; month: { jaar: number; maand: number } | null; updated: string | null; error?: string };

/** The newest of yesterday, the day before and the day before that for which `hasData` is true. */
async function latestDay(hasData: (day: Date) => Promise<boolean>): Promise<Freshness> {
    const yesterday = addDays(todayUTC(), -1);
    try {
        for (let i = 0; i < 3; i++) {
            const day = addDays(yesterday, -i);
            if (await hasData(day)) return { kind: "day", latest: day };
        }
        return { kind: "day", latest: null };
    } catch (err) {
        return { kind: "day", latest: null, error: (err as Error).message };
    }
}

export async function getFreshness() {
    const [meta, googleAds, microsoft, chatgpt, ga4, hubspot, costs] = await Promise.all([
        latestDay(async (d) => {
            const m = await getMetaPerCountry(d, d);
            return landen.some((l) => m[l.code].spend > 0);
        }),
        latestDay(async (d) => Object.values(await getGoogleAdsSpendPerCountry(d, d)).some((k) => k > 0)),
        latestDay(async (d) => {
            const ms = await getMicrosoftDaily(toISO(d), toISO(d));
            // getMicrosoftDaily never throws; an account that cannot be read must show as "niet bereikbaar", not as "no data"
            if (ms.errors.length && ms.total.spend === 0) throw new Error(ms.errors.join(" · "));
            return ms.total.spend > 0;
        }),
        // ChatGPT Ads: only checked when it is set up (OPENAI_ADS_API_KEY)
        CHATGPT_CONFIGURED
            ? latestDay(async (d) => {
                const gpt = await getChatgptDaily(toISO(d), toISO(d));
                if (gpt.errors.length && gpt.total.spend === 0) throw new Error(gpt.errors.join(" · "));
                return gpt.total.spend > 0;
            })
            : Promise.resolve<Freshness | null>(null),
        latestDay(async (d) => Object.values(await getGoogleAdsLeadsByCountry(d, d)).some((g) => g.sessions > 0)),
        getLatestLeadDate()
            .then((latest): Freshness => ({ kind: "moment", latest }))
            .catch((err: Error): Freshness => ({ kind: "moment", latest: null, error: err.message })),
        getKostenData()
            .then((data): Freshness => ({ kind: "month", month: laatsteMaand(data), updated: data.bijgewerkt }))
            .catch((err: Error): Freshness => ({ kind: "month", month: null, updated: null, error: err.message })),
    ]);
    return { meta, googleAds, microsoft, chatgpt, ga4, hubspot, costs };
}