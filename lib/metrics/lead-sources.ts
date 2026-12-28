import { toISO } from "@/lib/dates";
import {
    channelOf,
    classify,
    getFunnelContactsWithImports,
    getPropertyOptions,
    isImported,
    statusOf,
    SOURCE_CHANNELS,
    type Contact,
} from "@/lib/hubspot/hubspot-funnel";

/*
 * Where the HubSpot leads come from, in detail: to find out what is inside "Direct & overig".
 * Per original source (hs_analytics_source): how many leads, how many plan an appointment, and the most common
 * details: drill-down 1 and 2, how the contact was created (form, import, integration…) and the first form.
 */

/** HubSpot's original source values, in Dutch. */
const SOURCE_NAMES: Record<string, string> = {
    PAID_SOCIAL: "Betaalde social",
    PAID_SEARCH: "Betaald zoeken",
    ORGANIC_SEARCH: "Organisch zoeken",
    DIRECT_TRAFFIC: "Direct",
    REFERRALS: "Verwijzingen",
    OFFLINE: "Offline bronnen",
    SOCIAL_MEDIA: "Organische social",
    EMAIL_MARKETING: "E-mailmarketing",
    OTHER_CAMPAIGNS: "Andere campagnes",
    AI_REFERRALS: "AI-verwijzingen",
    "": "Geen bron",
};

/** How the contact record was made (hs_object_source), in Dutch. */
const CREATED_VIA: Record<string, string> = {
    FORM: "HubSpot-formulier",
    IMPORT: "import",
    INTEGRATION: "integratie",
    CRM_UI: "handmatig",
    API: "API",
    EMAIL: "e-mail",
    CONVERSATIONS: "chat",
    SALES: "sales-tool",
    MOBILE_IOS: "app",
    MOBILE_ANDROID: "app",
};

export type Top = { value: string; count: number }[];

export type LeadSource = {
    source: string;
    name: string;
    /** The channel this source counts under on Overzicht; null for imports, which do not count as leads. */
    channel: string | null;
    leads: number;
    share: number;
    appointments: number;
    rate: number | null;
    drillDown1: Top;
    drillDown2: Top;
    createdVia: Top;
    firstForm: Top;
};

function top(list: Contact[], valueOf: (c: Contact) => string | null | undefined, n = 3): Top {
    const counts = new Map<string, number>();
    for (const c of list) {
        const v = valueOf(c)?.trim();
        if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([value, count]) => ({ value, count }));
}

/** Imports get a row of their own, whatever their original source says (usually "Offline bronnen"). */
const IMPORT_ROW = "IMPORT";

/** `total`: the leads that count; `imported`: contacts from imports in the same period, which do not count. */
export async function getLeadSources(start: Date, end: Date): Promise<{ total: number; imported: number; sources: LeadSource[] }> {
    const [all, statusLabels] = await Promise.all([
        getFunnelContactsWithImports(toISO(start), toISO(end)),
        getPropertyOptions("hs_lead_status"),
    ]);
    const imported = all.filter(isImported).length;
    const total = all.length - imported;

    const bySource = new Map<string, Contact[]>();
    for (const c of all) {
        const s = isImported(c) ? IMPORT_ROW : (c.properties.hs_analytics_source ?? "");
        bySource.set(s, [...(bySource.get(s) ?? []), c]);
    }

    const sources = [...bySource.entries()]
        .map(([source, list]): LeadSource => {
            const appointments = list.filter((c) => (classify(statusOf(c, statusLabels) ?? undefined)?.step ?? 0) >= 2).length;
            const isImportRow = source === IMPORT_ROW;
            return {
                source,
                name: isImportRow ? "Import uit Thinkwise" : (SOURCE_NAMES[source] ?? source),
                channel: isImportRow ? null : SOURCE_CHANNELS.find((ch) => ch.key === channelOf(list[0]))!.name,
                leads: list.length,
                // share of the leads that count; imports have no share because they are not part of that total
                share: isImportRow || !total ? 0 : list.length / total,
                appointments,
                rate: list.length ? appointments / list.length : null,
                drillDown1: top(list, (c) => c.properties.hs_analytics_source_data_1),
                drillDown2: top(list, (c) => c.properties.hs_analytics_source_data_2),
                createdVia: top(list, (c) => {
                    const kind = c.properties.hs_object_source ?? "";
                    const detail = c.properties.hs_object_source_label || c.properties.hs_object_source_detail_1;
                    const name = CREATED_VIA[kind] ?? kind.toLowerCase().replace(/_/g, " ");
                    return kind ? (detail && detail !== kind ? `${name}: ${detail}` : name) : null;
                }),
                firstForm: top(list, (c) => c.properties.first_conversion_event_name),
            };
        })
        // the leads that count first, biggest first; the imports last
        .sort((a, b) => Number(a.channel === null) - Number(b.channel === null) || b.leads - a.leads);

    return { total, imported, sources };
}