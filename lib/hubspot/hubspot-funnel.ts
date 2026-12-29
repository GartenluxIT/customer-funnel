import { cache } from "react";
import { createdateFilters, PROPERTIES_URL, searchContacts, type Filter } from "@/lib/hubspot/hubspot";

/**
 * The customer journey in HubSpot, from lead to accepted quote.
 * The steps come from the lead status, which is how sales tracks each lead:
 *   New / Attempted → In contact → Appointment → Quote sent → Quote accepted.
 * The WhatsApp statuses count as their regular counterpart.
 */

// Internal names of Gartenlüx's own contact properties (Settings → Properties → internal name).
export const APPOINTMENT_DATE = "appointment_date_and_time";
export const APPOINTMENT_TYPE = "termintyp";
export const SHOWROOM_PLAN = "wann_planen_sie_unseren_showroom_zu_besuchen";
/** HubSpot's own "first sales engagement" date; empty for contacts nobody has contacted yet. */
export const FIRST_ENGAGEMENT = "hs_sa_first_engagement_date";

/** Contacts that count as a lead: lifecycle stage Lead or further, or a lead status set. */
const LEAD_STAGES = ["lead", "marketingqualifiedlead", "salesqualifiedlead", "opportunity", "customer", "evangelist"];

const CONTACT_PROPERTIES = [
    "createdate",
    "lifecyclestage",
    "hs_lead_status",
    "hs_analytics_source",
    "country",
    APPOINTMENT_DATE,
    APPOINTMENT_TYPE,
    SHOWROOM_PLAN,
    FIRST_ENGAGEMENT,
    "hubspot_owner_id",
    // how the contact was created: "IMPORT" means an existing customer from Thinkwise, not a lead (see isImported)
    "hs_object_source",
    // for "Waar komen de leads vandaan?" on Datakwaliteit: the details of the source
    "hs_analytics_source_data_1",
    "hs_analytics_source_data_2",
    "hs_object_source_label",
    "hs_object_source_detail_1",
    "first_conversion_event_name",
];

export type Contact = { id: string; properties: Record<string, string | null | undefined> };

/** HubSpot's search stops at 10.000 results per query; asking for more gives a bare "400 problem with the request". */
const SEARCH_LIMIT = 10_000;
const DAY_MS = 86_400_000;

/**
 * All contacts where `dateProperty` falls in [from, to), plus the extra filters of each OR-group.
 * Above HubSpot's 10.000-result limit the range is split in two halves until each half fits.
 */
async function searchRange(
    what: string,
    dateProperty: string,
    from: number,
    to: number,
    groups: Filter[][],
    properties: string[]
): Promise<Contact[]> {
    const filterGroups = groups.map((extra) => ({
        filters: [
            ...extra,
            { propertyName: dateProperty, operator: "GTE", value: String(from) },
            { propertyName: dateProperty, operator: "LT", value: String(to) },
        ],
    }));

    const page = (after?: string) =>
        searchContacts({ filterGroups, properties, limit: 200, ...(after && { after }) }).catch((err: Error) => {
            const range = `${new Date(from).toISOString().slice(0, 10)} t/m ${new Date(to - 1).toISOString().slice(0, 10)}`;
            throw new Error(`${err.message} (bij ophalen van ${what}, ${range})`);
        });

    const first = await page();
    if ((first.total ?? 0) >= SEARCH_LIMIT && to - from > DAY_MS) {
        const mid = from + Math.floor((to - from) / 2 / DAY_MS) * DAY_MS || from + DAY_MS;
        const [left, right] = await Promise.all([
            searchRange(what, dateProperty, from, mid, groups, properties),
            searchRange(what, dateProperty, mid, to, groups, properties),
        ]);
        return [...left, ...right];
    }

    const results: Contact[] = [...first.results];
    let after: string | undefined = first.paging?.next?.after;
    while (after) {
        const data = await page(after);
        results.push(...data.results);
        after = data.paging?.next?.after;
    }
    return results;
}

/** Start (inclusive) and end (exclusive, the day after) of a period in ms, as HubSpot filters want them. */
function rangeMs(startDate: string, endDate: string) {
    const [start, end] = createdateFilters(startDate, endDate).map((f) => Number(f.value));
    return { from: start, to: end };
}

/**
 * Contacts put into HubSpot with a file import. At Gartenlüx these are existing customers from Thinkwise,
 * not new inquiries, so they never count as a lead. Datakwaliteit still shows them, as a row of their own.
 */
export function isImported(c: Contact) {
    return c.properties.hs_object_source === "IMPORT";
}

/** All leads created in the period, also those that moved on to a later lifecycle stage. Imports do not count (see isImported). */
export const getFunnelContacts = cache(async (startDate: string, endDate: string): Promise<Contact[]> => {
    return (await getFunnelContactsWithImports(startDate, endDate)).filter((c) => !isImported(c));
});

/** The same contacts including the imports: only for Datakwaliteit, to show what is left out. */
export const getFunnelContactsWithImports = cache(async (startDate: string, endDate: string): Promise<Contact[]> => {
    const { from, to } = rangeMs(startDate, endDate);
    return searchRange(
        "leads",
        "createdate",
        from,
        to,
        [
            [{ propertyName: "lifecyclestage", operator: "IN", values: LEAD_STAGES }],
            [{ propertyName: "hs_lead_status", operator: "HAS_PROPERTY" }],
        ],
        CONTACT_PROPERTIES
    );
});

/** Contacts with an appointment date inside the period, whenever they became a lead. Imports do not count. */
export const getAppointments = cache(async (startDate: string, endDate: string): Promise<Contact[]> => {
    const { from, to } = rangeMs(startDate, endDate);
    const contacts = await searchRange("afspraken", APPOINTMENT_DATE, from, to, [[]], [APPOINTMENT_DATE, APPOINTMENT_TYPE, "hs_object_source"]);
    return contacts.filter((c) => !isImported(c));
});

/** Search filter with the same meaning as isImported, for counts that HubSpot makes itself (no contacts fetched). */
const NOT_IMPORTED: Filter = { propertyName: "hs_object_source", operator: "NEQ", value: "IMPORT" };

/** value → label of a dropdown property (lead status, Termintyp…). Empty if the property does not exist. */
export const getPropertyOptions = cache(async (name: string): Promise<Record<string, string>> => {
    const res = await fetch(`${PROPERTIES_URL}/${name}`, {
        headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` },
        next: { revalidate: 86400 },
    });
    if (!res.ok) return {};
    const data = await res.json();
    return Object.fromEntries((data.options ?? []).map((o: { value: string; label: string }) => [o.value, o.label]));
});

/** Number of contacts that entered each lifecycle stage in the period (HubSpot keeps a date per stage). */
export async function getStagesReached(startDate: string, endDate: string, stages: { value: string; label: string }[]) {
    const totals = await Promise.all(
        stages.map(async (stage) => {
            const filters = [
                ...createdateFilters(startDate, endDate).map((f) => ({
                    ...f,
                    propertyName: `hs_v2_date_entered_${stage.value}`,
                })),
                NOT_IMPORTED, // an import of existing customers would otherwise count as customers "reached" on the import day
            ];
            const data = await searchContacts({ filterGroups: [{ filters }], limit: 1 });
            return { ...stage, total: (data.total as number) ?? 0 };
        })
    );
    return totals;
}

// ---------- turning contacts into the funnel ----------

/** 0 lead · 1 contact · 2 appointment · 3 quote sent · 4 quote accepted. */
type Step = 0 | 1 | 2 | 3 | 4;
type Outcome = { step: Step; lost?: boolean; later?: boolean };

/** Lead status label → place in the journey. Matched on the label, so the internal values do not matter. */
export function classify(label: string | undefined): Outcome | null {
    if (!label) return null;
    const l = label.toLowerCase().replace(/^whatsapp\s+/, "").trim();
    if (l === "quote accepted") return { step: 4 };
    if (l === "quote sent") return { step: 3 };
    if (l === "appointment") return { step: 2 };
    if (l === "in contact") return { step: 1 };
    if (l === "no result" || l === "blocked") return { step: 0, lost: true };
    if (l === "future interest") return { step: 0, later: true };
    return { step: 0 }; // new, attempted to contact, tried to contact, anything new
}

const WAITING = new Set(["new", "attempted to contact", "tried to contact"]);

export type Funnel = {
    leads: number;
    contact: number;
    appointment: number;
    quote: number;
    won: number;
    lost: number;
    later: number;
    noStatus: number;
    /** Still New / Attempted to contact more than 48 hours after they came in. */
    waiting48h: number;
};

export function emptyFunnel(): Funnel {
    return { leads: 0, contact: 0, appointment: 0, quote: 0, won: 0, lost: 0, later: 0, noStatus: 0, waiting48h: 0 };
}

export function buildFunnel(contacts: Contact[], statusLabels: Record<string, string>, now = Date.now()): Funnel {
    const f = emptyFunnel();
    for (const c of contacts) {
        const raw = c.properties.hs_lead_status ?? undefined;
        const label = raw ? (statusLabels[raw] ?? raw) : undefined;
        const o = classify(label);
        f.leads++;
        if (!o) {
            f.noStatus++;
            continue;
        }
        if (o.step >= 1) f.contact++;
        if (o.step >= 2) f.appointment++;
        if (o.step >= 3) f.quote++;
        if (o.step >= 4) f.won++;
        if (o.lost) f.lost++;
        if (o.later) f.later++;

        const created = Date.parse(c.properties.createdate ?? "");
        const plain = label!.toLowerCase().replace(/^whatsapp\s+/, "");
        if (WAITING.has(plain) && now - created > 48 * 3_600_000) f.waiting48h++;
    }
    return f;
}

export function groupBy<T>(items: T[], keyOf: (item: T) => string): Record<string, T[]> {
    const groups: Record<string, T[]> = {};
    for (const item of items) (groups[keyOf(item)] ??= []).push(item);
    return groups;
}

/** Median hours from created to first sales contact; null if HubSpot has no first-engagement dates. */
export function medianHoursToFirstContact(contacts: Contact[]): { hours: number; measured: number } | null {
    const hours = contacts
        .map((c) => (Date.parse(c.properties[FIRST_ENGAGEMENT] ?? "") - Date.parse(c.properties.createdate ?? "")) / 3_600_000)
        .filter((h) => Number.isFinite(h) && h >= 0)
        .sort((a, b) => a - b);
    if (hours.length === 0) return null;
    const mid = Math.floor(hours.length / 2);
    return { hours: hours.length % 2 ? hours[mid] : (hours[mid - 1] + hours[mid]) / 2, measured: hours.length };
}

// ---------- grouping keys ----------

/** HubSpot's original source → the same channels as on the overview. */
export const SOURCE_CHANNELS = [
    { key: "meta", name: "Meta", description: "betaalde social", sources: ["PAID_SOCIAL"] },
    { key: "googleAds", name: "Betaald zoeken", description: "Google Ads + Bing", sources: ["PAID_SEARCH"] },
    { key: "organic", name: "Google organisch", description: "organisch zoeken", sources: ["ORGANIC_SEARCH"] },
    { key: "other", name: "Direct & overig", description: "direct, verwijzing, offline…", sources: [] as string[] },
] as const;

export type ChannelKey = (typeof SOURCE_CHANNELS)[number]["key"];

export function channelOf(c: Contact): ChannelKey {
    const source = c.properties.hs_analytics_source ?? "";
    return SOURCE_CHANNELS.find((ch) => (ch.sources as readonly string[]).includes(source))?.key ?? "other";
}

// HubSpot's "country" is free text: different spellings to one code
const COUNTRY_CODES: Record<string, string> = {
    nl: "NL", netherlands: "NL", "the netherlands": "NL", nederland: "NL", niederlande: "NL",
    de: "DE", germany: "DE", deutschland: "DE", duitsland: "DE", allemagne: "DE",
    be: "BE", belgium: "BE", belgië: "BE", belgie: "BE", belgien: "BE", belgique: "BE",
};

export function countryOf(c: Contact): string {
    const raw = c.properties.country?.trim();
    if (!raw) return "onbekend";
    return COUNTRY_CODES[raw.toLowerCase()] ?? "overig";
}

// ---------- the HubSpot figures for the overview ----------

export type HubspotFigures = {
    /** All leads that came in, whatever their lifecycle stage is now. */
    leads: number;
    appointments: number;
    quotes: number;
    won: number;
    /** Leads with an appointment, per paid channel, for the cost per appointment. */
    metaAppointments: number;
    googleAdsAppointments: number;
    /** Leads per original source, to hold against what Meta and GA4 report. */
    channelLeads: Record<ChannelKey, number>;
    /** Leads with an empty field: the HubSpot hygiene that the data-quality block shows. */
    missing: { source: number; status: number; country: number };
    /** The same figures per country the contact filled in (DE, NL, BE, overig, onbekend). */
    perCountry: Record<
        string,
        Omit<HubspotFigures, "perCountry" | "channelLeads" | "missing"> & { metaLeads: number; googleAdsLeads: number; organicLeads: number }
    >;
};

/** The journey figures for one period in one go: one search for the leads, the rest is counting. */
export async function getHubspotFigures(startDate: string, endDate: string): Promise<HubspotFigures> {
    const [contacts, statusLabels] = await Promise.all([
        getFunnelContacts(startDate, endDate),
        getPropertyOptions("hs_lead_status"),
    ]);
    const figures = (list: Contact[]) => {
        const total = buildFunnel(list, statusLabels);
        const byChannel = groupBy(list, channelOf);
        return {
            leads: total.leads,
            appointments: total.appointment,
            quotes: total.quote,
            won: total.won,
            metaAppointments: buildFunnel(byChannel.meta ?? [], statusLabels).appointment,
            googleAdsAppointments: buildFunnel(byChannel.googleAds ?? [], statusLabels).appointment,
            metaLeads: byChannel.meta?.length ?? 0,
            googleAdsLeads: byChannel.googleAds?.length ?? 0,
            organicLeads: byChannel.organic?.length ?? 0,
        };
    };
    const byCountry = groupBy(contacts, countryOf);
    const byChannel = groupBy(contacts, channelOf);
    return {
        ...figures(contacts),
        channelLeads: Object.fromEntries(SOURCE_CHANNELS.map((ch) => [ch.key, byChannel[ch.key]?.length ?? 0])) as Record<ChannelKey, number>,
        missing: {
            source: contacts.filter((c) => !c.properties.hs_analytics_source).length,
            status: contacts.filter((c) => !c.properties.hs_lead_status).length,
            country: byCountry.onbekend?.length ?? 0,
        },
        perCountry: Object.fromEntries(Object.entries(byCountry).map(([code, list]) => [code, figures(list)])),
    };
}

/** When the newest lead came into HubSpot (any period). Null if there is none. */
export async function getLatestLeadDate(): Promise<Date | null> {
    const data = await searchContacts({
        filterGroups: [
            { filters: [{ propertyName: "lifecyclestage", operator: "IN", values: LEAD_STAGES }, NOT_IMPORTED] },
            { filters: [{ propertyName: "hs_lead_status", operator: "HAS_PROPERTY" }, NOT_IMPORTED] },
        ],
        sorts: [{ propertyName: "createdate", direction: "DESCENDING" }],
        properties: ["createdate"],
        limit: 1,
    });
    const created = data.results?.[0]?.properties?.createdate;
    return created ? new Date(created) : null;
}

/** The lead status of a contact as lower-case label, WhatsApp variants folded in ("whatsapp in contact" → "in contact"). */
export function statusOf(c: Contact, statusLabels: Record<string, string>): string | null {
    const raw = c.properties.hs_lead_status;
    if (!raw) return null;
    return (statusLabels[raw] ?? raw).toLowerCase().replace(/^whatsapp\s+/, "").trim();
}

/** HubSpot users who can own a contact: id → name. Empty if the token may not read owners. */
export const getOwners = cache(async (): Promise<Record<string, string>> => {
    const owners: Record<string, string> = {};
    let after: string | undefined;
    do {
        const res = await fetch(`https://api.hubapi.com/crm/v3/owners?limit=100${after ? `&after=${after}` : ""}`, {
            headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` },
            next: { revalidate: 86400 },
        });
        if (!res.ok) return owners;
        const data = await res.json();
        for (const o of data.results ?? []) {
            owners[o.id] = [o.firstName, o.lastName].filter(Boolean).join(" ") || o.email || `Eigenaar ${o.id}`;
        }
        after = data.paging?.next?.after;
    } while (after);
    return owners;
});