import { getHubspotFigures } from "@/lib/hubspot/hubspot-funnel";
import { GA_SITES, getGoogleLeadsPerCountry, type GaSite } from "@/lib/google/google-analytics";
import { getGoogleAdsSpendPerCountry } from "@/lib/google/google-ads";
import { getMicrosoftDaily } from "@/lib/microsoft/microsoft-ads";
import { getChatgptDaily } from "@/lib/chatgpt/chatgpt-ads";
import { getMetaPerCountry, landen, type LandCode } from "@/lib/meta/meta";
import { toISO } from "@/lib/dates";
import { track } from "@/lib/source-progress";

const gaSites = (Object.keys(GA_SITES) as GaSite[]).filter(
    (site) => GA_SITES[site].propertyId && GA_SITES[site].inTotaal
);

/** Leads en afspraken uit GA4, opgeteld over de sites die in het totaal meetellen. */
export async function getGoogleLeadTotals(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((site) => getGoogleLeadsPerCountry(start, end, site)));

    let ads = 0, organisch = 0, adsAfspraken = 0, organischAfspraken = 0, microsoft = 0, microsoftAfspraken = 0;
    for (const perLand of perSite) {
        for (const land of Object.values(perLand)) {
            ads += land.adsLeads;
            organisch += land.organischLeads;
            adsAfspraken += land.adsAfspraken;
            organischAfspraken += land.organischAfspraken;
            microsoft += land.microsoftLeads;
            microsoftAfspraken += land.microsoftAfspraken;
        }
    }
    return { ads, organisch, adsAfspraken, organischAfspraken, microsoft, microsoftAfspraken };
}

/** Paid search and organic traffic in GA4 per country (DE, NL, BE, onbekend), added up over the sites that count in the total.
 *  leads / appointments / sessions: Google Ads (google / cpc); microsoft…: Microsoft Advertising (bing / cpc). */
export async function getGoogleAdsLeadsByCountry(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((site) => getGoogleLeadsPerCountry(start, end, site)));
    type Row = { leads: number; appointments: number; sessions: number; organicLeads: number; microsoftLeads: number; microsoftAppointments: number };
    const result: Record<string, Row> = {};
    for (const perLand of perSite) {
        for (const [code, land] of Object.entries(perLand)) {
            const r = (result[code] ??= { leads: 0, appointments: 0, sessions: 0, organicLeads: 0, microsoftLeads: 0, microsoftAppointments: 0 });
            r.leads += land.adsLeads;
            r.appointments += land.adsAfspraken;
            r.sessions += land.adsSessies;
            r.organicLeads += land.organischLeads;
            r.microsoftLeads += land.microsoftLeads;
            r.microsoftAppointments += land.microsoftAfspraken;
        }
    }
    return result;
}

/** The plain counts of one country. Rates (cost per lead…) are worked out from these, per country. */
export type CountryFigures = {
    metaLeads: number;
    metaSpend: number;
    metaAppointments: number;
    googleAdsLeads: number;
    googleAdsSpend: number;
    googleAdsAppointments: number;
    googleAdsAfspraken: number;
    googleOrganischLeads: number;
    microsoftSpend: number;
    microsoftConversions: number;
    /** Microsoft Advertising leads according to GA4 (bing / cpc). */
    microsoftLeads: number;
    chatgptSpend: number;
    chatgptConversions: number;
    hubspotLeads: number;
    hubspotAppointments: number;
    hubspotQuotes: number;
    hubspotWon: number;
    /** HubSpot leads per original source, for the data-quality check per country. */
    hubspotMetaLeads: number;
    hubspotGoogleAdsLeads: number;
    hubspotOrganicLeads: number;
};

/** Country codes used in the splits. "overig" only occurs in HubSpot (e.g. Austria). */
export const COUNTRY_CODES = ["DE", "NL", "BE", "overig", "onbekend"] as const;

export type Kerncijfers = {
    /** HubSpot leads per original source and leads with empty fields, for the data-quality block. */
    hubspotChannelLeads: { meta: number; googleAds: number; organic: number; other: number };
    hubspotMissing: { source: number; status: number; country: number };
    /** Where the numbers come from per country. Meta: where the ad was shown; Google Ads: the account's
     *  country; GA4: the visitor's country; HubSpot: the country the lead filled in. */
    countries: Record<string, CountryFigures>;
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
    googleAdsLeads: number;
    googleOrganischLeads: number;
    googleAdsAfspraken: number;
    metaSpend: number;
    googleAdsSpend: number;
    /** Microsoft Advertising (Bing): spend and conversions (UET), per the Microsoft report. */
    microsoftSpend: number;
    microsoftConversions: number;
    microsoftCpa: number;
    /** Microsoft Advertising leads according to GA4 (bing / cpc), counted the same way as the Google Ads leads. */
    microsoftLeads: number;
    microsoftCpl: number;
    /** Set when a Microsoft account could not be read; the totals then miss that account. */
    microsoftError?: string;
    /** ChatGPT Ads: spend and conversions (ChatGPT Ads pixel or Conversions API), per the OpenAI Ads API. */
    chatgptSpend: number;
    chatgptConversions: number;
    chatgptCpa: number;
    /** Set when ChatGPT Ads could not be read; the online spend then misses it. */
    chatgptError?: string;
    /** Meta + Google Ads + Microsoft + ChatGPT Ads. */
    onlineSpend: number;
    metaCpl: number; // kosten per Meta-lead
    googleAdsCpl: number; // Google Ads-kosten per lead volgens GA4
};

/** Alle kerncijfers voor één periode, uit alle online bronnen, ook per land. */
export async function getKerncijfers(start: Date, end: Date): Promise<Kerncijfers> {
    const [hubspot, meta, ga, adsSpend, microsoft, chatgpt] = await Promise.all([
        // track: the loading screen shows per source when it has answered (lib/source-progress.ts)
        track("hubspot", getHubspotFigures(toISO(start), toISO(end))),
        track("meta", getMetaPerCountry(start, end)),
        track("ga4", getGoogleAdsLeadsByCountry(start, end)),
        track("googleAds", getGoogleAdsSpendPerCountry(start, end)),
        track("microsoft", getMicrosoftDaily(toISO(start), toISO(end))),
        track("chatgpt", getChatgptDaily(toISO(start), toISO(end))),
    ]);

    const countries = Object.fromEntries(
        COUNTRY_CODES.map((code): [string, CountryFigures] => {
            const m = landen.some((l) => l.code === code) ? meta[code as LandCode] : undefined;
            const g = ga[code];
            const h = hubspot.perCountry[code];
            return [
                code,
                {
                    metaLeads: m?.leads ?? 0,
                    metaSpend: m?.spend ?? 0,
                    metaAppointments: h?.metaAppointments ?? 0,
                    googleAdsLeads: g?.leads ?? 0,
                    googleAdsSpend: adsSpend[code] ?? 0,
                    googleAdsAppointments: h?.googleAdsAppointments ?? 0,
                    googleAdsAfspraken: g?.appointments ?? 0,
                    googleOrganischLeads: g?.organicLeads ?? 0,
                    microsoftSpend: microsoft.perCountry[code]?.spend ?? 0,
                    microsoftConversions: microsoft.perCountry[code]?.conversions ?? 0,
                    microsoftLeads: g?.microsoftLeads ?? 0,
                    chatgptSpend: chatgpt.perCountry[code]?.spend ?? 0,
                    chatgptConversions: chatgpt.perCountry[code]?.conversions ?? 0,
                    hubspotLeads: h?.leads ?? 0,
                    hubspotAppointments: h?.appointments ?? 0,
                    hubspotQuotes: h?.quotes ?? 0,
                    hubspotWon: h?.won ?? 0,
                    hubspotMetaLeads: h?.metaLeads ?? 0,
                    hubspotGoogleAdsLeads: h?.googleAdsLeads ?? 0,
                    hubspotOrganicLeads: h?.organicLeads ?? 0,
                },
            ];
        })
    );

    // totals from the sources themselves, so nothing gets lost in a country code we do not list
    const metaLeads = landen.reduce((som, land) => som + meta[land.code].leads, 0);
    const metaSpend = landen.reduce((som, land) => som + meta[land.code].spend, 0);
    const googleAdsSpend = Object.values(adsSpend).reduce((som, k) => som + k, 0);
    const gaAll = Object.values(ga);
    const googleAdsLeads = gaAll.reduce((s, g) => s + g.leads, 0);
    const microsoftLeads = gaAll.reduce((s, g) => s + g.microsoftLeads, 0);

    return {
        hubspotChannelLeads: hubspot.channelLeads,
        hubspotMissing: hubspot.missing,
        countries,
        hubspotLeads: hubspot.leads,
        hubspotAppointments: hubspot.appointments,
        hubspotQuotes: hubspot.quotes,
        hubspotWon: hubspot.won,
        metaAppointments: hubspot.metaAppointments,
        googleAdsAppointments: hubspot.googleAdsAppointments,
        // a cost per something without any of that something cannot be calculated: NaN, shown as "–"
        metaCostPerAppointment: hubspot.metaAppointments ? metaSpend / hubspot.metaAppointments : NaN,
        googleAdsCostPerAppointment: hubspot.googleAdsAppointments ? googleAdsSpend / hubspot.googleAdsAppointments : NaN,
        metaLeads,
        googleAdsLeads,
        googleOrganischLeads: gaAll.reduce((s, g) => s + g.organicLeads, 0),
        googleAdsAfspraken: gaAll.reduce((s, g) => s + g.appointments, 0),
        metaSpend,
        googleAdsSpend,
        microsoftSpend: microsoft.total.spend,
        microsoftConversions: microsoft.total.conversions,
        microsoftCpa: microsoft.total.conversions ? microsoft.total.spend / microsoft.total.conversions : NaN,
        microsoftLeads,
        microsoftCpl: microsoftLeads ? microsoft.total.spend / microsoftLeads : NaN,
        microsoftError: microsoft.errors.length ? microsoft.errors.join(" · ") : undefined,
        chatgptSpend: chatgpt.total.spend,
        chatgptConversions: chatgpt.total.conversions,
        chatgptCpa: chatgpt.total.conversions ? chatgpt.total.spend / chatgpt.total.conversions : NaN,
        chatgptError: chatgpt.errors.length ? chatgpt.errors.join(" · ") : undefined,
        onlineSpend: metaSpend + googleAdsSpend + microsoft.total.spend + chatgpt.total.spend,
        metaCpl: metaLeads ? metaSpend / metaLeads : NaN,
        googleAdsCpl: googleAdsLeads ? googleAdsSpend / googleAdsLeads : NaN,
    };
}