import { connection } from "next/server";
import { Suspense } from "react";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import PageLoading from "@/components/ui/PageLoading";


export default function MicrosoftPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<PageLoading message="Kosten en campagnes ophalen uit Microsoft Advertisement" />}>
      <MicrosoftContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MicrosoftContent({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  return (
    <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>
      <p className="text-gray-500">Deze pagina komt binnenkort.</p>
    </main>
  );
}