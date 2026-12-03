import { connection } from "next/server";
import { getMetaDATA } from "@/lib/meta";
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

  const metaDATA = await getMetaDATA(start, end);
  const metaKostenFormatted = Number(metaDATA.data[0]?.spend ?? 0)
  const metaImpessionsFormatted = Number(metaDATA.data[0]?.impressions ?? 0)
  const metaClicksFormatted = Number(metaDATA.data[0]?.clicks ?? 0)
  const metaCtrFormatted = Number(metaDATA.data[0]?.ctr ?? 0)
  const metaCpcFormatted = Number(metaDATA.data[0]?.cpc ?? 0)
  const metaCpmFormatted = Number(metaDATA.data[0]?.cpm ?? 0)

  const cards = [
    {
      label: "Meta spend DE incl. Jobs",
      value: metaKostenFormatted,
    },
    {
      label: "Meta impressies",
      value: metaImpessionsFormatted,
    },
    {
      label: "Meta klikken",
      value: metaClicksFormatted,
    },
    {
      label: "Meta CTR (Click Through Rate)",
      value: metaCtrFormatted,
    },
    {
      label: "Meta CPC (Cost Per Click)",
      value: metaCpcFormatted,
    },
    {
      label: "Meta CPM (Cost Per Mille (1.000 vertoningen))",
      value: metaCpmFormatted,
    }];

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {
          cards.map(({ label, value }) => (
            <div
              key={label}
              className="flex flex-col gap-1 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <span className="text-sm font-medium text-gray-500">
                {label}
              </span>

              <span className="text-sm font-medium text-red-500">
                {start.toISOString().slice(0, 10)} -{" "}
                {end.toISOString().slice(0, 10)}
              </span>

              <span className="text-3xl font-semibold text-gray-900">
                {value}
              </span>
            </div>
          ))}
      </div>

      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          De Meta Marketing Insights API
        </h2>
        <p className="text-sm text-gray-700">
          Klikken, vertoningen en kosten
        </p>
      </section>

    </main>
  );
}
