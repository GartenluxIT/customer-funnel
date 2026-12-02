const SEARCH_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts/search";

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
function getLeadFilters(startDate?: string, endDate?: string) {
    const filters = [{ propertyName: "lifecyclestage", operator: "EQ", value: "lead" }];


    const start = startDate ? parseDate(startDate) : undefined;
    if (start) {
        filters.push(
            { propertyName: "createdate", operator: "GTE", value: String(start.getTime()) },
        );
    }
    if (endDate) {
        if (!start) {
            throw new Error("Voor een einddatum is ook een startdatum vereist.");
        }
        const end = parseDate(endDate);
        if (end < start) {
            throw new Error("De einddatum mag niet voor de startdatum liggen.");
        }
        end.setUTCDate(end.getUTCDate() + 1);
        filters.push({ propertyName: "createdate", operator: "LT", value: String(end.getTime()) });
    }

    return [{ filters }];
}

async function searchContacts(body: object) {
    const res = await fetch(SEARCH_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`HubSpot fout: ${res.status} ${await res.text()}`);
    return res.json();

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

// export async function getLeads(startDate?: string, endDate?: string) {
//     const data = await searchContacts({
//         filterGroups: getLeadFilters(startDate, endDate),
//         properties: ["firstname", "lastname", "email", "createdate", "hs_analytics_source"],
//         limit: 200,
//     });
//     return data.results;
// }
