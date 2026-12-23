import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/overview/Overzicht";
import PageLoading from "@/components/ui/PageLoading";
import { addDays, todayUTC, type ComparisonPeriod } from "@/lib/dates";
import { LOADING } from "@/components/ui/loadingLayouts";

/**
 * Same weekday a year earlier: 52 weeks back (364 days).
 * A Tuesday is compared with a Tuesday; the same date could fall on a Sunday, when there are far fewer leads.
 * Prefer the same date? Use: new Date(Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate()))
 */
const sameWeekdayLastYear = (d: Date) => addDays(d, -364);

const day = (d: Date) => ({ start: d, end: d });

export default function DayPage() {
  return (
    <Suspense fallback={<PageLoading {...LOADING.overview} message="Gegevens van gisteren ophalen…" />}>
      <DayContent />
    </Suspense>
  );
}

async function DayContent() {
  await connection();
  const yesterday = addDays(todayUTC(), -1);

  const comparisons: ComparisonPeriod[] = [
    { ...day(addDays(yesterday, -1)), label: "vs eergisteren" },
    { ...day(sameWeekdayLastYear(yesterday)), label: "vs vorig jaar" },
  ];

  return <Overzicht start={yesterday} end={yesterday} comparisons={comparisons} targets="monthToDate" />;
}