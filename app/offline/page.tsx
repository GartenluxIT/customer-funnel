import { connection } from "next/server";
import { Suspense } from "react";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KostenOverzicht from "@/components/costs/KostenOverzicht";
import PageLoading from "@/components/ui/PageLoading";
import { LOADING } from "@/components/ui/loadingLayouts";


export default function OfflinePage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<PageLoading {...LOADING.offline} message="Kostenoverzicht ophalen…" />}>
      <OfflineContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OfflineContent({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  return (
    <main className="dashboard-page">
      <div className="mb-4 card-grid">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>
      <KostenOverzicht start={start} end={end} compare={compare} />
    </main>
  );
}