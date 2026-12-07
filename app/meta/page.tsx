import { connection } from "next/server";
import { Suspense } from "react";
import { getMetaPerCountry } from "@/lib/meta";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import KpiCard from "@/components/KpiCard";
import FacebookIcon from "@/components/FacebookIcon";
import Flag from "@/components/Flag";
import PeriodCard from "@/components/PeriodCard";
import { landen } from "@/lib/meta";

export default function MetaPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <MetaContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MetaContent({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  const [nu, vorig] = await Promise.all([
    getMetaPerCountry(start, end),
    compare ? getMetaPerCountry(compare.start, compare.end) : null,
  ]);

  const cards = [
    { label: "Spend", key: "spend", format: "currency", higherIsBetter: false },
    { label: "Leads", key: "leads", format: "number" },
    { label: "Cost per Lead", key: "cpl", format: "currency", higherIsBetter: false },
    { label: "Conversieratio", key: "conversieratio", format: "percent" },
    { label: "Impressies", key: "impressions", format: "number" },
    { label: "Klikken", key: "clicks", format: "number" },
    { label: "CTR", key: "ctr", format: "percent" },
    { label: "CPC", key: "cpc", format: "currency", higherIsBetter: false },
  ] as const;





  return (
    <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>


      {landen.map((land) => (
        <details key={land.code} open className="group mb-6 rounded-sm bg-surface shadow-sm">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-4 select-none [&::-webkit-details-marker]:hidden">
            <Flag code={land.code} />
            <h2 className="text-xl font-semibold text-gray-900">{land.naam}</h2>
            <svg
              viewBox="0 0 20 20"
              className="ml-auto h-5 w-5 text-gray-400 transition-transform group-open:rotate-180"
              aria-hidden="true"
            >
              <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </summary>

          <div className="grid grid-cols-1 gap-4 bg-gray-100 p-4 md:grid-cols-2">
            {cards.map((c) => (
              <KpiCard
                key={c.key}
                label={c.label}
                value={nu[land.code][c.key]}
                previous={vorig?.[land.code][c.key]}
                format={c.format}
                higherIsBetter={"higherIsBetter" in c ? c.higherIsBetter : true}
                icon={<FacebookIcon />}
              />
            ))}
          </div>
        </details>
      ))}
    </main>
  );
}