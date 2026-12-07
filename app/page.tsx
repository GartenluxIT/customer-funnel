import { connection } from "next/server";
import { Suspense } from "react";
import { getAllLeads } from "@/lib/hubspot";
import { resolvePeriods, toISO, type PeriodParams } from "@/lib/dates";

import PeriodCard from "@/components/PeriodCard";
import KpiCard from "@/components/KpiCard";
import FacebookIcon from "@/components/FacebookIcon";
import HubSpotIcon from "@/components/HubSpotIcon";
import { getMetaPerCountry } from "@/lib/meta";


export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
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
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  const [leadsPerBron, previousLeads, nu, vorig] = await Promise.all([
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

  const cards = [
    // { label: "Spend", key: "spend", format: "currency", higherIsBetter: false },
    {
      label: "Lifecyclestage leads HubSpot",
      key: "leadsHS",
      value: leadsPerBron.length,
      previous: previousLeads?.length,
      format: "number",
      icon: <HubSpotIcon />,
    },
    {
      label: "Meta leads",
      key: "leadsFB",
      value: metaLeads(nu),
      previous: vorig ? metaLeads(vorig) : undefined,
      format: "number",
      icon: <FacebookIcon />,
    },
    // { label: "Cost per Lead", key: "cpl", format: "currency", higherIsBetter: false },
    // { label: "Conversieratio", key: "conversieratio", format: "percent" },
    // { label: "Impressies", key: "impressions", format: "number" },
    // { label: "Klikken", key: "clicks", format: "number" },
    // { label: "CTR", key: "ctr", format: "percent" },
    // { label: "CPC", key: "cpc", format: "currency", higherIsBetter: false },
  ] as const;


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


      <div className="grid grid-cols-1 gap-4 bg-gray-100 p-4 md:grid-cols-2">
        {cards.map((c) => (
          <KpiCard
            key={c.key}
            label={c.label}
            value={c.value}
            previous={c.previous}
            format={c.format}
            higherIsBetter={true}
            icon={c.icon}
          />
        ))}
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