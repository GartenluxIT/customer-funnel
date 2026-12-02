import { connection } from "next/server";
import { getMetaSpend } from "@/lib/meta";
import { defaultPeriod, parseDate } from "@/lib/dates";
export default async function MetaPage({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
  await connection();
  const { startDate, endDate } = await searchParams;
  const fallback = defaultPeriod();

  let start = parseDate(startDate, fallback.start);
  let end = parseDate(endDate, fallback.end);
  if (start > end) [start, end] = [end, start];

  const metaKosten = await getMetaSpend(start, end);


  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="inline-flex flex-col gap-1 rounded-xl border border-gray-200 bg-white p-5  shadow-sm">
        <span className="text-sm font-medium text-gray-500">Meta spend DE incl. Jobs</span>
        <span className="text-sm font-medium text-red-500">
          {start.toISOString().slice(0, 10)} - {end.toISOString().slice(0, 10)}
        </span>
        <span className="text-3xl font-semibold text-gray-900">{metaKosten}</span>
      </div>
      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Meta: klikken, vertoningen en kosten	Meta Marketing API</h2>
        <p className="text-sm text-gray-700">
          Meta: de Insights API

          Voor Meta is dit de eenvoudigere van de twee. Maak in Meta Business Manager een system user aan met toegang tot je advertentieaccount en genereer daar een token. Zo'n token verloopt niet zoals een gewoon gebruikerstoken, waardoor je de hele OAuth-flow met refresh tokens kunt overslaan. Dat scheelt je de database waar ik het eerder over had.
        </p>
      </section>
    </main>
  );
}
