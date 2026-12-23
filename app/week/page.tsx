import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/overview/Overzicht";
import { addDays, todayUTC, type ComparisonPeriod } from "@/lib/dates";
import PageLoading from "@/components/ui/PageLoading";
import { LOADING } from "@/components/ui/loadingLayouts";

/** Same day n months earlier; clamps to the last day of a shorter month (31 mrt → 28 feb). */
function shiftMonths(date: Date, months: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

/** A 7-day window ending on `end`. */
const week = (end: Date) => ({ start: addDays(end, -6), end });

export default function WeekPage() {
  return (
    <Suspense fallback={<PageLoading  {...LOADING.overview} message="Gegevens van afgelopen week ophalen…" />}>
      <WeekContent />
    </Suspense>
  );
}

async function WeekContent() {
  await connection();
  const yesterday = addDays(todayUTC(), -1);

  const current = week(yesterday);
  const comparisons: ComparisonPeriod[] = [
    { ...week(shiftMonths(yesterday, -1)), label: "vs vorige maand" },
    { ...week(shiftMonths(yesterday, -12)), label: "vs vorig jaar" },
  ];

  return <Overzicht start={current.start} end={current.end} comparisons={comparisons} />;
}