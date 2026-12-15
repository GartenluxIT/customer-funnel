import { connection } from "next/server";
import { Suspense } from "react";
import Overzicht from "@/components/Overzicht";
import { addDays, todayUTC } from "@/lib/dates";



export default function MonthlyPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Maand data laden...</main>}>
      <MonthlyContent />
    </Suspense>
  );
}

async function MonthlyContent() {
  await connection();
  const gisteren = addDays(todayUTC(), -1);
  const jaar = gisteren.getUTCFullYear();
  const maand = gisteren.getUTCMonth();

  // deze maand, van de 1e tot en met gisteren
  const start = new Date(Date.UTC(jaar, maand, 1));
  const dagen = gisteren.getUTCDate();

  // vorige maand, over hetzelfde aantal dagen
  const vorigeStart = new Date(Date.UTC(jaar, maand - 1, 1));
  const dagenVorigeMaand = new Date(Date.UTC(jaar, maand, 0)).getUTCDate();
  const vorigeEind = new Date(Date.UTC(jaar, maand - 1, Math.min(dagen, dagenVorigeMaand)));

  return (
    <>
      <Overzicht start={start} end={gisteren} compare={{ start: vorigeStart, end: vorigeEind }} />
    </>
  );
}