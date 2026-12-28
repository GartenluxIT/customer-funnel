import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/overview/Overzicht";
import PageLoading from "@/components/ui/PageLoading";
import { overviewComparisons, periodDays, resolvePeriods, todayUTC, type PeriodParams } from "@/lib/dates";
import { LOADING } from "@/components/ui/loadingLayouts";

/**
 * Overzicht: one page for every period, chosen with the date button in the tab bar (formerly Dag, Week, Maand, Flex).
 * Without a period in the URL it shows yesterday, like the former Dag page.
 * Gisteren, Laatste 7 dagen and Vorige maand keep their two comparisons (see standardComparisons in lib/dates.ts).
 */
export default function OverviewPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <Suspense fallback={<PageLoading {...LOADING.overview} message="Overzicht ophalen…" />}>
      <OverviewContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OverviewContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const now = new Date();
  const period = resolvePeriods(await searchParams, now, "yesterday");
  const comparisons = overviewComparisons(period, todayUTC(now));

  return (
    <Overzicht
      start={period.start}
      end={period.end}
      comparisons={comparisons}
      // one day says little against a monthly target: judge the month so far (as the former Dag page did)
      targets={periodDays(period.start, period.end) === 1 ? "monthToDate" : "period"}
      showCostExplanation
    />
  );
}