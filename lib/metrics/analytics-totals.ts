import type { getAnalyticsPerCountry } from "@/lib/google/google-analytics";

type PerCountry = Awaited<ReturnType<typeof getAnalyticsPerCountry>>;
/** The figures of one country, taken from what getAnalyticsPerCountry returns. */
type AnalyticsMetrics = PerCountry[keyof PerCountry];

/** Analytics figures plus the organic lead figures, for one country or for the whole site. */
export type SiteMetrics = AnalyticsMetrics & {
    organischLeads: number;
    organischSessies: number;
    organischAfspraken: number;
};

type Leads = { organischLeads: number; organischSessies: number; organischAfspraken: number };

export function combine(analytics: AnalyticsMetrics, leads: Leads): SiteMetrics {
    return {
        ...analytics,
        organischLeads: leads.organischLeads,
        organischSessies: leads.organischSessies,
        organischAfspraken: leads.organischAfspraken,
    };
}

/**
 * The whole site: counts are added up, rates and the average duration are weighted by sessions.
 * (A plain average of the countries would let 95 "Onbekend" sessions weigh as much as 12.000 from Germany.)
 * Users are added up too; someone who visits from two countries counts twice, which is rare.
 */
export function siteTotal(countries: SiteMetrics[]): SiteMetrics {
    const sum = (key: keyof SiteMetrics) => countries.reduce((s, c) => s + c[key], 0);
    const sessions = sum("sessions");
    const weighted = (key: keyof SiteMetrics) =>
        sessions ? countries.reduce((s, c) => s + c[key] * c.sessions, 0) / sessions : 0;

    return {
        sessions,
        users: sum("users"),
        newUsers: sum("newUsers"),
        pageViews: sum("pageViews"),
        keyEvents: sum("keyEvents"),
        keyEventRate: weighted("keyEventRate"),
        engagementRate: weighted("engagementRate"),
        avgSessionDuration: weighted("avgSessionDuration"),
        organischLeads: sum("organischLeads"),
        organischSessies: sum("organischSessies"),
        organischAfspraken: sum("organischAfspraken"),
    };
}