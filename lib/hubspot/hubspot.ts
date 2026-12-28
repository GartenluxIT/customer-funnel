const SEARCH_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts/search";
const SEARCH_REQUEST_INTERVAL_MS = 250;
const MAX_SECONDLY_RETRIES = 3;

let nextSearchRequestAt = 0;

export function parseDate(date: string) {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date
    ) {
        throw new Error(`Ongeldige datum voor HubSpot-filter: ${date}`);
    }
    return parsed;
}

export function defaultPeriod() {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)); // 1e van vorige maand
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));       // laatste dag vorige maand
    return { start, end };
}
export type Filter = { propertyName: string; operator: string; value?: string; values?: string[] };

export function createdateFilters(startDate?: string, endDate?: string): Filter[] {
    const filters: Filter[] = [];

    const start = startDate ? parseDate(startDate) : undefined;
    if (start) {
        filters.push({ propertyName: "createdate", operator: "GTE", value: String(start.getTime()) });
    }
    if (endDate) {
        if (!start) throw new Error("Voor een einddatum is ook een startdatum vereist.");
        const end = parseDate(endDate);
        if (end < start) throw new Error("De einddatum mag niet voor de startdatum liggen.");
        end.setUTCDate(end.getUTCDate() + 1);
        filters.push({ propertyName: "createdate", operator: "LT", value: String(end.getTime()) });
    }

    return filters;
}

function getLeadFilters(startDate?: string, endDate?: string) {
    return [{
        filters: [
            { propertyName: "lifecyclestage", operator: "EQ", value: "lead" },
            ...createdateFilters(startDate, endDate),
        ],
    }];
}

export async function searchContacts(body: object) {
    for (let attempt = 0; ; attempt++) {
        const now = Date.now();
        const requestAt = Math.max(now, nextSearchRequestAt);
        nextSearchRequestAt = requestAt + SEARCH_REQUEST_INTERVAL_MS;
        await new Promise((resolve) => setTimeout(resolve, requestAt - now));

        const res = await fetch(SEARCH_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            next: { revalidate: 300 },
        });
        if (res.ok) return res.json();

        const errorBody = await res.text();
        const isSecondlyRateLimit =
            res.status === 429 && /"policyName"\s*:\s*"SECONDLY"/.test(errorBody);
        if (!isSecondlyRateLimit || attempt >= MAX_SECONDLY_RETRIES) {
            throw new Error(`HubSpot fout: ${res.status} ${errorBody}`);
        }

        const retryAfter = res.headers.get("Retry-After");
        const retryAfterSeconds = retryAfter === null ? Number.NaN : Number(retryAfter);
        const delay = Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0
            ? retryAfterSeconds * 1000
            : 1000 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
    }

}

export async function getAllLeads(startDate?: string, endDate?: string) {
    const leads = [];
    let after: string | undefined;

    do {
        const data = await searchContacts({
            filterGroups: getLeadFilters(startDate, endDate),
            properties: ["firstname", "lastname", "email", "hs_analytics_source", "createdate", "country",],
            limit: 200,
            ...(after && { after }),
        });
        leads.push(...data.results);
        after = data.paging?.next?.after;
    } while (after);

    return leads;
}

export async function getShowroomVisitorCount(startDate: string, endDate: string): Promise<number> {
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    if (end < start) {
        throw new Error("De einddatum mag niet voor de startdatum liggen.");
    }

    end.setUTCDate(end.getUTCDate() + 1);
    const data = await searchContacts({
        filterGroups: [{
            filters: [
                { propertyName: "appointment_date_and_time", operator: "HAS_PROPERTY" },
                { propertyName: "appointment_date_and_time", operator: "GTE", value: String(start.getTime()) },
                { propertyName: "appointment_date_and_time", operator: "LT", value: String(end.getTime()) },
            ],
        }],
        properties: ["appointment_date_and_time"],
        limit: 1,
    });

    return data.total;
}




export const PROPERTIES_URL = "https://api.hubapi.com/crm/properties/2026-09/0-1";

export type LifecycleStage = { value: string; label: string; order: number };
export type StageCount = LifecycleStage & { total: number };

export async function getLifecycleStages(): Promise<LifecycleStage[]> {
    const res = await fetch(`${PROPERTIES_URL}/lifecyclestage`, {
        headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` },
        next: { revalidate: 86400 }, // fases veranderen zelden: 1 dag cachen
    });
    if (!res.ok) throw new Error(`HubSpot fout: ${res.status} ${await res.text()}`);

    const data = await res.json();
    return (data.options ?? [])
        .filter((o: any) => !o.hidden)
        .sort((a: any, b: any) => a.displayOrder - b.displayOrder)
        .map((o: any) => ({ value: o.value, label: o.label, order: o.displayOrder }));
}

async function countContacts(filters: Filter[]): Promise<number> {
    const data = await searchContacts({ filterGroups: [{ filters }], limit: 1 });
    return data.total ?? 0;
}

export async function getContactsPerLifecycleStage(startDate: string, endDate: string) {
    const stages = await getLifecycleStages();
    const periode = createdateFilters(startDate, endDate);

    const totals = await Promise.all(
        stages.map((stage) =>
            countContacts([{ propertyName: "lifecyclestage", operator: "EQ", value: stage.value }, ...periode])
        )
    );

    const zonderFase = await countContacts([
        { propertyName: "lifecyclestage", operator: "NOT_HAS_PROPERTY" },
        ...periode,
    ]);

    return {
        stages: stages.map((stage, i): StageCount => ({ ...stage, total: totals[i] })),
        zonderFase,
    };
}