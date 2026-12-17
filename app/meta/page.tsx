import { connection } from "next/server";
import { Suspense } from "react";
import { getMetaPerCountry, landen } from "@/lib/meta";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import KpiCard from "@/components/ui/KpiCard";
import Flag from "@/components/ui/Flag";
import PeriodCard from "@/components/ui/PeriodCard";
import Section from "@/components/ui/Section";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import type { MetaMetrics } from "@/lib/meta";
import SectionHeading from "@/components/ui/SectionHeading";
import FacebookIcon from "@/components/icons/FacebookIcon";
import PageLoading from "@/components/ui/PageLoading";

const META_BLAUW = "#1877F2";

export default function MetaPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<PageLoading message="Kosten en campagnes ophalen uit Meta" />}>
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
    { label: "Spend", key: "spend", format: "currency", higherIsBetter: false, icon: "kosten" },
    { label: "Leads", key: "leads", format: "number", icon: "conversies" },
    { label: "Cost per Lead", key: "cpl", format: "currency", higherIsBetter: false, icon: "kostenPerConversie" },
    { label: "Conversieratio", key: "conversieratio", format: "percent", icon: "conversieratio" },
    { label: "Impressies", key: "impressions", format: "number", icon: "impressies" },
    { label: "Klikken", key: "clicks", format: "number", icon: "klikken" },
    { label: "CTR", key: "ctr", format: "percent", icon: "ctr" },
    { label: "CPC", key: "cpc", format: "currency", higherIsBetter: false, icon: "cpc" },
  ] as const satisfies readonly {
    label: string;
    key: keyof MetaMetrics;
    format: "currency" | "number" | "percent";
    higherIsBetter?: boolean;
    icon: MetricSoort;
  }[];

  const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

  const totaalSpend = landen.reduce((som, land) => som + nu[land.code].spend, 0);
  const totaalLeads = landen.reduce((som, land) => som + nu[land.code].leads, 0);

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>
      <SectionHeading
        title="Meta"
        subtitle={`${landen.length} landen · ${new Intl.NumberFormat("nl-NL").format(totaalLeads)} leads · rechtstreeks uit Meta Ads`}
        icon={<FacebookIcon />}
        accent="#1877F2"
        aside={
          <>
            <p className="text-xs text-gray-500">Totale kosten</p>
            <p className="text-xl font-semibold text-gray-900">{euro.format(totaalSpend)}</p>
          </>
        }
      />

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
                icon={<MetricIcon soort={c.icon} color={META_BLAUW} />}
              />
            ))}
          </div>
        </Section>
      ))}
    </main>
  );
}