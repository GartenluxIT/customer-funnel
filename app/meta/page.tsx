import { connection } from "next/server";
import { Suspense } from "react";
import { getMetaPerCountry, landen } from "@/lib/meta";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import KpiCard from "@/components/KpiCard";
import FacebookIcon from "@/components/icons/FacebookIcon";
import Flag from "@/components/Flag";
import PeriodCard from "@/components/PeriodCard";
import Section from "@/components/Section";

export default function MetaPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-5xl px-6 py-8">Dashboard laden...</main>}>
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
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>

      {landen.map((land) => (
        <Section
          key={land.code}
          title={land.naam}
          icon={<Flag code={land.code} />}
          iconClassName="flex h-6 w-7 items-center"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
        </Section>
      ))}
    </main>
  );
}