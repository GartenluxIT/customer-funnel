import { Suspense } from "react";
import { getAllLeads } from "@/lib/hubspot";

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
  const { startDate, endDate } = await searchParams;
  if (Array.isArray(startDate) || Array.isArray(endDate)) {
    throw new Error("Start- en einddatum mogen elk maar één keer worden opgegeven.");
  }

  const allLeads = await getAllLeads(startDate, endDate);

  const leadsBySource = allLeads.reduce<Record<string, typeof allLeads>>((groups, lead) => {
    const source = lead.properties?.hs_analytics_source || "Unknown";
    (groups[source] ??= []).push(lead);
    return groups;
  }, {});

  const leadsByCountry = allLeads.reduce<Record<string, typeof allLeads>>((groups, lead) => {
    const country = lead.properties?.country || "Unknown";
    (groups[country] ??= []).push(lead);
    return groups;
  }, {});

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">

      <div className="inline-flex flex-col gap-1 rounded-xl border border-gray-200 bg-white p-5  shadow-sm">
        <span className="text-sm font-medium text-gray-500">Totaal aantal lifecyclestage leads hubspot</span>
        <span className="text-3xl font-semibold text-gray-900">{allLeads.length}</span>
      </div>

      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Leads per analytics source</h2>
        <ul className="space-y-2">
          {Object.entries(leadsBySource).map(([source, leads]) => (
            <li key={source} className="flex justify-between text-sm text-gray-700">
              <span>{source}</span>
              <span>{leads.length}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Leads per land</h2>
        <ul className="space-y-2">
          {Object.entries(leadsByCountry).map(([country, leads]) => (
            <li key={country} className="flex justify-between text-sm text-gray-700">
              <span>{country}</span>
              <span>{leads.length}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Advertentiekosten</h2>
        <p className="text-sm text-red-500 pb-4">Nog niet beschikbaar</p>

        <h2 className="mb-4 text-lg font-semibold text-gray-900">CPC = besteed bedrag ÷ advertentieklikken</h2>
        <p className="text-sm text-red-500 pb-4">Nog niet beschikbaar</p>

        <h2 className="mb-4 text-lg font-semibold text-gray-900">CPL = besteed bedrag ÷ toegeschreven leads</h2>
        <p className="text-sm text-red-500 pb-4">Nog niet beschikbaar</p>
        <h2 className="mb-4 text-lg font-semibold text-gray-900 italic">Extra informatie</h2>
        <p className="text-sm text-gray-700">
          HubSpot bevestigde eind 2025 nog dat externe advertentiedata niet via de HubSpot API op te halen is, omdat die data rechtstreeks uit de API's van de advertentienetwerken komt. De Ads-tool van HubSpot combineert die data vervolgens met contacten, analytics en formulierinzendingen om conversies te berekenen. Die gecombineerde cijfers blijven binnen HubSpot.</p>
      </section>

    </main>
  );
}