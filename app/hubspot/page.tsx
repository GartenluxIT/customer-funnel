import { getAllLeads } from "@/lib/hubspot";
import { Suspense } from "react";


export default function HubSpotPage({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <HubSpotContent searchParams={searchParams} />
    </Suspense>
  );
}
async function HubSpotContent({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
  const { startDate, endDate } = await searchParams;
  if (Array.isArray(startDate) || Array.isArray(endDate)) {
    throw new Error("Start- en einddatum mogen elk maar één keer worden opgegeven.");
  }
  const allLeads = await getAllLeads(startDate, endDate);
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-semibold pb-2">HubSpot</h1>
      <div className="inline-flex flex-col gap-1 rounded-xl border border-gray-200 bg-white p-5  shadow-sm">
        <span className="text-sm font-medium text-gray-500">Totaal aantal lifecyclestage leads hubspot</span>
        <span className="text-3xl font-semibold text-gray-900">{allLeads.length}</span>
      </div>
    </main>
  );
}
