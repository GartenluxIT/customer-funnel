import { getAllLeads, getShowroomVisitorCount } from "@/lib/hubspot";
import { GA_SITES, getGoogleLeadsPerCountry, type GaSite } from "@/lib/google-analytics";
import { getGoogleAdsSpend } from "@/lib/google-ads";
import { getMetaPerCountry, landen } from "@/lib/meta";
import { toISO } from "@/lib/dates";

const gaSites = (Object.keys(GA_SITES) as GaSite[]).filter(
    (site) => GA_SITES[site].propertyId && GA_SITES[site].inTotaal
);

/** Leads en afspraken uit GA4, opgeteld over de sites die in het totaal meetellen. */
export async function getGoogleLeadTotals(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((site) => getGoogleLeadsPerCountry(start, end, site)));

    let ads = 0, organisch = 0, adsAfspraken = 0, organischAfspraken = 0;
    for (const perLand of perSite) {
        for (const land of Object.values(perLand)) {
            ads += land.adsLeads;
            organisch += land.organischLeads;
            adsAfspraken += land.adsAfspraken;
            organischAfspraken += land.organischAfspraken;
        }
    }
    return { ads, organisch, adsAfspraken, organischAfspraken };
}

export type Kerncijfers = {
    hubspotLeads: number;
    showroombezoekers: number;
    metaLeads: number;
    googleAdsLeads: number;
    googleOrganischLeads: number;
    googleAdsAfspraken: number;
    metaSpend: number;
    googleAdsSpend: number;
    onlineSpend: number;
    metaCpl: number; // kosten per Meta-lead
    googleAdsCpl: number; // Google Ads-kosten per lead volgens GA4
};

/** Alle kerncijfers voor één periode, uit alle online bronnen. */
export async function getKerncijfers(start: Date, end: Date): Promise<Kerncijfers> {
    const [leads, showroom, meta, google, googleAdsSpend] = await Promise.all([
        getAllLeads(toISO(start), toISO(end)),
        getShowroomVisitorCount(toISO(start), toISO(end)),
        getMetaPerCountry(start, end),
        getGoogleLeadTotals(start, end),
        getGoogleAdsSpend(start, end),
    ]);

    const metaLeads = landen.reduce((som, land) => som + meta[land.code].leads, 0);
    const metaSpend = landen.reduce((som, land) => som + meta[land.code].spend, 0);

    return {
        hubspotLeads: leads.length,
        showroombezoekers: showroom,
        metaLeads,
        googleAdsLeads: google.ads,
        googleOrganischLeads: google.organisch,
        googleAdsAfspraken: google.adsAfspraken,
        metaSpend,
        googleAdsSpend,
        onlineSpend: metaSpend + googleAdsSpend,
        metaCpl: metaLeads ? metaSpend / metaLeads : 0,
        googleAdsCpl: google.ads ? googleAdsSpend / google.ads : 0,
    };
}