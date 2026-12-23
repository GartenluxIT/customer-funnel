import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/overview/Overzicht";
import { PeriodParams, resolvePeriods } from "@/lib/dates";
import PageLoading from "@/components/ui/PageLoading";
import { LOADING } from "@/components/ui/loadingLayouts";



export default function FlexPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <Suspense fallback={<PageLoading  {...LOADING.overview} message="Gegevens van flex periode ophalen…" />}>
      <FlexContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FlexContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  return (
    <Overzicht
      start={start}
      end={end}
      comparisons={compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : []}
      showCostExplanation
    />
  );
}