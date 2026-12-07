// export async function GET() {
//     const res = await fetch("https://api.hubapi.com/crm/objects/2026-09/contacts/search", {
//         method: "POST",
//         headers: {
//             Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`,
//             "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//             filterGroups: [{ filters: [{ propertyName: "lifecyclestage", operator: "EQ", value: "lead" }] }],
//             properties: ["firstname", "lastname", "email", "createdate", "lifecyclestage", "hs_analytics_source"],
//             limit: 200,
//         }),
//     });

//     if (!res.ok) {
//         console.error("HubSpot fout:", res.status, await res.text());
//         return Response.json({ error: "HubSpot fout" }, { status: res.status });
//     }
//     return Response.json(await res.json());
// }