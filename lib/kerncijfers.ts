import { getHubspotFigures } from "@/lib/hubspot-funnel";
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

/** Google Ads traffic in GA4 per country (DE, NL, BE, onbekend), added up over the sites that count in the total. */
export async function getGoogleAdsLeadsByCountry(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((site) => getGoogleLeadsPerCountry(start, end, site)));
    const result: Record<string, { leads: number; appointments: number; sessions: number }> = {};
    for (const perLand of perSite) {
        for (const [code, land] of Object.entries(perLand)) {
            const r = (result[code] ??= { leads: 0, appointments: 0, sessions: 0 });
            r.leads += land.adsLeads;
            r.appointments += land.adsAfspraken;
            r.sessions += land.adsSessies;
        }
    }
    return result;
}

export type Kerncijfers = {
    /** HubSpot, leads that came in during the period (every lifecycle stage, also those already further). */
    hubspotLeads: number;
    /** Of those leads: how many reached an appointment, a quote, an accepted quote (lead status now). */
    hubspotAppointments: number;
    hubspotQuotes: number;
    hubspotWon: number;
    metaAppointments: number;
    googleAdsAppointments: number;
    metaCostPerAppointment: number;
    googleAdsCostPerAppointment: number;
    metaLeads: number;
    /** Meta leads per country where the ad was shown (DE, NL, BE, onbekend). */
    metaLeadsPerCountry: Record<string, number>;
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
    const [hubspot, meta, google, googleAdsSpend] = await Promise.all([
        getHubspotFigures(toISO(start), toISO(end)),
        getMetaPerCountry(start, end),
        getGoogleLeadTotals(start, end),
        getGoogleAdsSpend(start, end),
    ]);

    const metaLeads = landen.reduce((som, land) => som + meta[land.code].leads, 0);
    const metaSpend = landen.reduce((som, land) => som + meta[land.code].spend, 0);

    return {
        hubspotLeads: hubspot.leads,
        hubspotAppointments: hubspot.appointments,
        hubspotQuotes: hubspot.quotes,
        hubspotWon: hubspot.won,
        metaAppointments: hubspot.metaAppointments,
        googleAdsAppointments: hubspot.googleAdsAppointments,
        metaCostPerAppointment: hubspot.metaAppointments ? metaSpend / hubspot.metaAppointments : 0,
        googleAdsCostPerAppointment: hubspot.googleAdsAppointments ? googleAdsSpend / hubspot.googleAdsAppointments : 0,
        metaLeads,
        metaLeadsPerCountry: Object.fromEntries(landen.map((land) => [land.code, meta[land.code].leads])),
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