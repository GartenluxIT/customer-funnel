import { cache } from "react";
import { toISO } from "@/lib/dates";

/**
 * The best (and worst) performing Meta ads of a period, with their creative for a preview.
 * 1. Insights per ad (level=ad), split by country, summed over all ad accounts.
 * 2. For the ads shown: name, status, share link and creative (image or video still).
 */
const API = `https://graph.facebook.com/${process.env.META_API_VERSION ?? "v23.0"}`;
const ACCOUNTS = (process.env.META_AD_ACCOUNTS ?? process.env.META_AD_ACCOUNT_ID ?? "")
    .split(",")
    .map((id) => id.trim().replace(/^act_/, ""))
    .filter(Boolean);
const EXCLUDE = (process.env.META_EXCLUDE_CAMPAIGNS ?? "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

/** Below this an ad has too little data to call it good or bad. */
export const MIN_SPEND = 50;
export const MIN_LEADS = 3;

export type AdSort = "cpl" | "leads" | "ctr" | "worst";

export type AdStats = {
    id: string;
    name: string;
    campaign: string;
    spend: number;
    impressions: number;
    linkClicks: number;
    leads: number;
    /** Country with the most spend for this ad. */
    country: string;
};

export type AdWithCreative = AdStats & {
    status?: string;
    previewLink?: string;
    image?: string;
    title?: string;
    body?: string;
    isVideo: boolean;
};

const COUNTRY_CODES = new Set(["DE", "NL", "BE"]);

async function graph(path: string, params: Record<string, string>) {
    const query = new URLSearchParams({ ...params, access_token: process.env.META_TOKEN! });
    const res = await fetch(`${API}/${path}?${query}`, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Meta fout: ${res.status} ${await res.text()}`);
    return res.json();
}

/** All ads with spend in the period, summed over accounts and countries. */
export const getAdStats = cache(async (startISO: string, endISO: string): Promise<AdStats[]> => {
    const byAd = new Map<string, AdStats & { spendPerCountry: Record<string, number> }>();

    for (const account of ACCOUNTS) {
        const params: Record<string, string> = {
            level: "ad",
            fields: "ad_id,ad_name,campaign_name,spend,impressions,actions",
            breakdowns: "country",
            time_range: JSON.stringify({ since: startISO, until: endISO }),
            limit: "500",
        };
        if (EXCLUDE.length > 0) {
            params.filtering = JSON.stringify(EXCLUDE.map((w) => ({ field: "campaign.name", operator: "NOT_CONTAIN", value: w })));
        }

        let page = await graph(`act_${account}/insights`, params);
        for (; ;) {
            for (const row of page.data ?? []) {
                const action = (type: string) => Number(row.actions?.find((a: any) => a.action_type === type)?.value ?? 0);
                const ad =
                    byAd.get(row.ad_id) ??
                    { id: row.ad_id, name: row.ad_name, campaign: row.campaign_name, spend: 0, impressions: 0, linkClicks: 0, leads: 0, country: "onbekend", spendPerCountry: {} as Record<string, number> };
                const spend = Number(row.spend ?? 0);
                ad.spend += spend;
                ad.impressions += Number(row.impressions ?? 0);
                ad.linkClicks += action("link_click");
                ad.leads += action("lead");
                const country = COUNTRY_CODES.has(row.country) ? row.country : "onbekend";
                ad.spendPerCountry[country] = (ad.spendPerCountry[country] ?? 0) + spend;
                byAd.set(row.ad_id, ad);
            }
            const next = page.paging?.next;
            if (!next) break;
            const res = await fetch(next, { next: { revalidate: 3600 } });
            if (!res.ok) throw new Error(`Meta fout: ${res.status} ${await res.text()}`);
            page = await res.json();
        }
    }

    return [...byAd.values()].map(({ spendPerCountry, ...ad }) => ({
        ...ad,
        country: Object.entries(spendPerCountry).sort(([, a], [, b]) => b - a)[0]?.[0] ?? "onbekend",
    }));
});

const cpl = (a: AdStats) => (a.leads ? a.spend / a.leads : Infinity);
const ctr = (a: AdStats) => (a.impressions ? a.linkClicks / a.impressions : 0);

/**
 * The ads to show, ranked. Only ads with enough data count (MIN_SPEND and, for cost per lead, MIN_LEADS).
 * "worst": highest cost per lead among ads with enough spend, including ads with spend but no leads at all.
 */
export function rankAds(ads: AdStats[], sort: AdSort, count = 12): AdStats[] {
    const enough = ads.filter((a) => a.spend >= MIN_SPEND);
    switch (sort) {
        case "cpl":
            return enough.filter((a) => a.leads >= MIN_LEADS).sort((a, b) => cpl(a) - cpl(b)).slice(0, count);
        case "leads":
            return enough.sort((a, b) => b.leads - a.leads || cpl(a) - cpl(b)).slice(0, count);
        case "ctr":
            return enough.filter((a) => a.impressions >= 1000).sort((a, b) => ctr(b) - ctr(a)).slice(0, count);
        case "worst":
            return enough.sort((a, b) => cpl(b) - cpl(a) || b.spend - a.spend).slice(0, count);
    }
}

/**
 * Name, status, share link and the creative's image for a list of ads.
 * One request per ad (Meta dropped the multi-id "?ids=" lookup in v26), all at the same time; with 12 ads
 * that is at most 24 small requests. An ad that fails just shows without preview.
 */
export async function withCreatives(ads: AdStats[]): Promise<AdWithCreative[]> {
    return Promise.all(
        ads.map(async (a): Promise<AdWithCreative> => {
            try {
                const d = await graph(a.id, {
                    fields: "effective_status,preview_shareable_link,creative{id,image_url,title,body,object_type,video_id}",
                });
                const c = d.creative ?? {};
                // no full image (video, carousel): ask for a larger still, the default thumbnail is only 64 px
                const still =
                    !c.image_url && c.id
                        ? await graph(c.id, { fields: "thumbnail_url", thumbnail_width: "600", thumbnail_height: "600" })
                            .then((t) => t.thumbnail_url as string | undefined)
                            .catch(() => undefined)
                        : undefined;
                return {
                    ...a,
                    status: d.effective_status,
                    previewLink: d.preview_shareable_link,
                    image: c.image_url ?? still,
                    title: c.title,
                    body: c.body,
                    isVideo: Boolean(c.video_id) || c.object_type === "VIDEO",
                };
            } catch {
                return { ...a, isVideo: false };
            }
        })
    );
}

export async function getTopAds(start: Date, end: Date, sort: AdSort) {
    const stats = await getAdStats(toISO(start), toISO(end));
    return { ads: await withCreatives(rankAds(stats, sort)), total: stats.length };
}