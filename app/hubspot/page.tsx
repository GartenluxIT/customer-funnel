import { connection } from "next/server";
import { Suspense } from "react";
import { getAllLeads } from "@/lib/hubspot";
import { resolvePeriods, toISO, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/PeriodCard";
import HubSpotIcon from "@/components/HubSpotIcon";
import { getMetaPerCountry } from "@/lib/meta";


export default function HubspotPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <HubspotContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HubspotContent({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  const [leadsPerBron] = await Promise.all([
    getAllLeads(toISO(start), toISO(end)),
    compare ? getAllLeads(toISO(compare.start), toISO(compare.end)) : null,
    getMetaPerCountry(start, end),
    compare ? getMetaPerCountry(compare.start, compare.end) : null,
  ]);

  const metaLeads = (
    period: Awaited<ReturnType<typeof getMetaPerCountry>> | null,
  ) => period
      ? Object.values(period).reduce((total, metrics) => total + metrics.leads, 0)
      : 0;


  const leadsBySource = leadsPerBron.reduce<Record<string, typeof leadsPerBron>>((groups, lead) => {
    const source = lead.properties?.hs_analytics_source || "Unknown";
    (groups[source] ??= []).push(lead);
    return groups;
  }, {});

  const leadsByCountry = leadsPerBron.reduce<Record<string, typeof leadsPerBron>>((groups, lead) => {
    const country = lead.properties?.country || "Unknown";
    (groups[country] ??= []).push(lead);
    return groups;
  }, {});

  return (
    <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>


      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
          <span className="h-5 w-5 shrink-0">
            <HubSpotIcon />
          </span>
          Leads per analytics source
        </h2>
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
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
          <span className="h-5 w-5 shrink-0">
            <HubSpotIcon />
          </span>Leads per land</h2>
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
        <code className="text-sm text-gray-700">
          HubSpot bevestigde eind 2025 nog dat externe advertentiedata niet via de HubSpot API op te halen is, omdat die data rechtstreeks uit de API's van de advertentienetwerken komt. De Ads-tool van HubSpot combineert die data vervolgens met contacten, analytics en formulierinzendingen om conversies te berekenen. Die gecombineerde cijfers blijven binnen HubSpot.</code>
      </section>

    </main >
  );
}