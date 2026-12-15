import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/Overzicht";
import { PeriodParams, resolvePeriods } from "@/lib/dates";



export default function FlexPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Daily laden...</main>}>
      <FlexContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FlexContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  return <Overzicht start={start} end={end} compare={compare} toonKostenUitleg />;
}