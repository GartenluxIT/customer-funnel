import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/overview/Overzicht";
import { todayUTC, type ComparisonPeriod } from "@/lib/dates";
import PageLoading from "@/components/ui/PageLoading";
import { LOADING } from "@/components/ui/loadingLayouts";

const shortMonth = new Intl.DateTimeFormat("nl-NL", { month: "short", year: "2-digit", timeZone: "UTC" });

function month(year: number, monthIndex: number) {
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 0)),
  };
}

function label(start: Date) {
  return `vs ${shortMonth.format(start).replace(".", "")}`; // "vs okt 26"
}

export default function MonthPage() {
  return (
    <Suspense fallback={<PageLoading  {...LOADING.overview} message="Gegevens van afgelopen maand ophalen…" />}>
      <MonthContent />
    </Suspense>
  );
}

async function MonthContent() {
  await connection();
  const today = todayUTC();
  const year = today.getUTCFullYear();
  const m = today.getUTCMonth();

  const lastMonth = month(year, m - 1);
  const monthBefore = month(year, m - 2);
  const sameMonthLastYear = month(year - 1, m - 1);

  const comparisons: ComparisonPeriod[] = [
    { ...monthBefore, label: label(monthBefore.start) },
    { ...sameMonthLastYear, label: label(sameMonthLastYear.start) },
  ];

  return <Overzicht start={lastMonth.start} end={lastMonth.end} comparisons={comparisons} />;
}