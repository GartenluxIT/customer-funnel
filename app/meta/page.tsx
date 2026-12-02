import { getMetaSpend } from "@/lib/meta";

export default function MetaPage() {
  const start = "2027-11-01";
  const end = "2026-11-30"
  const metaKosten = getMetaSpend(start, end);

  console.log("Meta kosten:", metaKosten);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Auth0 fixen</h2>
        <p className="text-sm text-red-500 pb-4">Meta: klikken, vertoningen en kosten	Meta Marketing API</p>
        <p className="text-sm text-gray-700">
          Meta: de Insights API

          Voor Meta is dit de eenvoudigere van de twee. Maak in Meta Business Manager een system user aan met toegang tot je advertentieaccount en genereer daar een token. Zo'n token verloopt niet zoals een gewoon gebruikerstoken, waardoor je de hele OAuth-flow met refresh tokens kunt overslaan. Dat scheelt je de database waar ik het eerder over had.
        </p>
      </section>
    </main>
  );
}
