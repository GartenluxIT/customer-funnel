import { cache } from "react";
import { CUSTOMER_IDS, adsQuery, landVan, periode, uitRij } from "@/lib/google/google-ads";

/**
 * The best (and worst) performing Google Ads ads of a period, with what is needed for a preview:
 * - search ads (responsive search ads): headlines, descriptions and the landing page, shown as a search result;
 * - display ads: the first image;
 * - video ads: the YouTube still.
 * Performance Max campaigns have no separate ads (Google mixes the assets itself), so they are not in this list.
 */
export const MIN_SPEND = 50;
export const MIN_CONVERSIONS = 3;

export type GoogleAdSort = "cpa" | "conversions" | "ctr" | "worst";

export type GoogleAd = {
    id: string;
    account: string;
    country: string | null;
    campaign: string;
    adGroup: string;
    type: "search" | "display" | "video" | "other";
    status: string;
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
    headlines: string[];
    descriptions: string[];
    url?: string;
    image?: string;
};

const PIN_ORDER: Record<string, number> = { HEADLINE_1: 0, HEADLINE_2: 1, HEADLINE_3: 2, DESCRIPTION_1: 0, DESCRIPTION_2: 1 };

/** Text assets in the order Google most likely shows them: pinned ones first, then as written. */
function texts(list: any[] | undefined): string[] {
    return (list ?? [])
        .map((t, i) => ({ text: t.text as string, order: PIN_ORDER[t.pinnedField] ?? 10 + i }))
        .sort((a, b) => a.order - b.order)
        .map((t) => t.text)
        .filter(Boolean);
}

const youtubeStill = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** All ads with impressions in the period, per account. One query for the ads, one for their images. */
export const getGoogleAds = cache(async (start: Date, end: Date): Promise<{ ads: GoogleAd[]; errors: string[] }> => {
    const ads: GoogleAd[] = [];
    const errors: string[] = [];

    await Promise.all(
        CUSTOMER_IDS.map(async (account) => {
            try {
                const rows = await adsQuery(
                    account,
                    `SELECT ad_group_ad.ad.id, ad_group_ad.ad.type, ad_group_ad.ad.final_urls, ad_group_ad.status,
                  ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions,
                  ad_group_ad.ad.responsive_display_ad.headlines, ad_group_ad.ad.responsive_display_ad.descriptions,
                  ad_group_ad.ad.responsive_display_ad.marketing_images,
                  ad_group_ad.ad.video_responsive_ad.videos, ad_group_ad.ad.video_responsive_ad.headlines,
                  campaign.name, ad_group.name,
                  metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions
           FROM ad_group_ad
           WHERE ${periode(start, end)} AND metrics.impressions > 0`
                );

                // one row per ad, summed over the period by Google; collect the image and video assets to look up
                const imageAssets = new Set<string>();
                const videoAssets = new Set<string>();
                const parsed = rows.map((r) => {
                    const ad = r.adGroupAd?.ad ?? {};
                    const rsa = ad.responsiveSearchAd;
                    const rda = ad.responsiveDisplayAd;
                    const vra = ad.videoResponsiveAd;
                    const firstImage: string | undefined = rda?.marketingImages?.[0]?.asset;
                    const firstVideo: string | undefined = vra?.videos?.[0]?.asset;
                    if (firstImage) imageAssets.add(firstImage);
                    if (firstVideo) videoAssets.add(firstVideo);
                    const type: GoogleAd["type"] = rsa ? "search" : rda ? "display" : vra ? "video" : "other";
                    return {
                        firstImage,
                        firstVideo,
                        ad: {
                            id: String(ad.id),
                            account,
                            country: landVan(account),
                            campaign: r.campaign?.name ?? "",
                            adGroup: r.adGroup?.name ?? "",
                            type,
                            status: r.adGroupAd?.status ?? "",
                            ...uitRij(r.metrics),
                            headlines: texts(rsa?.headlines ?? rda?.headlines ?? vra?.headlines),
                            descriptions: texts(rsa?.descriptions ?? rda?.descriptions),
                            url: ad.finalUrls?.[0],
                        } satisfies GoogleAd,
                    };
                });

                // image URLs and YouTube ids of the assets
                const assetNames = [...imageAssets, ...videoAssets];
                const assetUrl: Record<string, string> = {};
                if (assetNames.length > 0) {
                    const assetRows = await adsQuery(
                        account,
                        `SELECT asset.resource_name, asset.image_asset.full_size.url, asset.youtube_video_asset.youtube_video_id
             FROM asset WHERE asset.resource_name IN (${assetNames.map((n) => `'${n}'`).join(",")})`
                    );
                    for (const a of assetRows) {
                        const video = a.asset?.youtubeVideoAsset?.youtubeVideoId;
                        const image = a.asset?.imageAsset?.fullSize?.url;
                        if (image) assetUrl[a.asset.resourceName] = image;
                        else if (video) assetUrl[a.asset.resourceName] = youtubeStill(video);
                    }
                }

                for (const p of parsed) {
                    const image = (p.firstImage && assetUrl[p.firstImage]) || (p.firstVideo && assetUrl[p.firstVideo]) || undefined;
                    ads.push({ ...p.ad, image });
                }
            } catch (err) {
                errors.push(`Account ${account}: ${(err as Error).message.slice(0, 160)}`);
            }
        })
    );

    return { ads, errors };
});

const cpa = (a: GoogleAd) => (a.conversions ? a.spend / a.conversions : Infinity);
const ctr = (a: GoogleAd) => (a.impressions ? a.clicks / a.impressions : 0);

/** The ads to show, ranked. Only ads with enough data count, so one lucky conversion does not top the list. */
export function rankGoogleAds(ads: GoogleAd[], sort: GoogleAdSort, count = 12): GoogleAd[] {
    const enough = ads.filter((a) => a.spend >= MIN_SPEND);
    switch (sort) {
        case "cpa":
            return enough.filter((a) => a.conversions >= MIN_CONVERSIONS).sort((a, b) => cpa(a) - cpa(b)).slice(0, count);
        case "conversions":
            return enough.sort((a, b) => b.conversions - a.conversions || cpa(a) - cpa(b)).slice(0, count);
        case "ctr":
            return enough.filter((a) => a.impressions >= 1000).sort((a, b) => ctr(b) - ctr(a)).slice(0, count);
        case "worst":
            return enough.sort((a, b) => cpa(b) - cpa(a) || b.spend - a.spend).slice(0, count);
    }
}