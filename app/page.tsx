import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/Overzicht";
import { addDays, todayUTC } from "@/lib/dates";


export default function DailyPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <DailyContent />
    </Suspense>
  );
}

async function DailyContent() {
  await connection();
  const gisteren = addDays(todayUTC(), -1);
  const vergelijk = addDays(gisteren, -7); // zelfde dag vorige week; -1 voor de dag ervoor

  return <Overzicht start={gisteren} end={gisteren} compare={{ start: vergelijk, end: vergelijk }} />;
}