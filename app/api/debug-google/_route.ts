import { GA_SITES, getTrafficSources, type GaSite } from "@/lib/google/google-analytics";
import { addDays, todayUTC } from "@/lib/dates";

export async function GET() {
    const end = addDays(todayUTC(), -1);
    const start = addDays(end, -29); // laatste 30 dagen
    const sites = (Object.keys(GA_SITES) as GaSite[]).filter((s) => GA_SITES[s].propertyId);

    const result = [];
    for (const site of sites) {
        try {
            result.push(await getTrafficSources(site, start, end));
        } catch (err) {
            result.push({ site, fout: String(err) });
        }
    }
    return Response.json(result);
}


// 1. Waarom het 0 was: er bestaat geen generate_lead

// Geen enkele site heeft een event generate_lead. Jullie gebruiken eigen namen, en die verschillen per site:

// Site	Lead-events	Aantal (30 dagen)
// Gartenlüx DE	Conversie_DE-beratung-anfrage, Conversie_DE-termin-anfrage, Conversie_DE-Kontakt-anfrage	55 + 34 + 28
// Gartenlüx NL	offerte_aanvragen, afspraak_maken, contact	16 + 10 + 2
// Gartenluex.de	alleen het algemene form_submit	49