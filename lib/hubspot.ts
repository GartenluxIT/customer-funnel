const SEARCH_URL = "https://api.hubapi.com/crm/objects/2026-09/contacts/search";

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

export async function getAllLeads() {
    const leads = [];
    let after: string | undefined;

    do {
        const data = await searchContacts({
            filterGroups: [{ filters: [{ propertyName: "lifecyclestage", operator: "EQ", value: "lead" }] }],
            properties: ["firstname", "lastname", "email", "hs_analytics_source", "createdate", "hs_analytics_source"],
            limit: 200,
            ...(after && { after }),
        });
        leads.push(...data.results);
        after = data.paging?.next?.after;
    } while (after);

    return leads;
}

export async function getLeads() {
    const res = await fetch(SEARCH_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            filterGroups: [{ filters: [{ propertyName: "lifecyclestage", operator: "EQ", value: "lead" }] }],
            properties: ["firstname", "lastname", "email", "createdate", "hs_analytics_source"],
            limit: 200,
        }),
        next: { revalidate: 300 }, // 5 minuten cachen, spaart je HubSpot rate limit
    });
    if (!res.ok) throw new Error(`HubSpot fout: ${res.status}`);
    return (await res.json()).results;
}