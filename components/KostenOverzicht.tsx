import KpiCard from "@/components/KpiCard";
import SectionHeading from "@/components/SectionHeading";
import Section from "@/components/Section";
import BreakdownList, { type BreakdownRow } from "@/components/BreakdownList";
import EuroIcon from "@/components/icons/EuroIcon";
import type { Period } from "@/lib/dates";
import {
    getKostenData,
    kostenIn,
    laatsteMaand,
    maandLabel,
    maandenInPeriode,
    maandenZonderData,
    nietViaApi,
    offline,
    omzetIn,
    overig,
    periodeLabel,
    som,
    somPer,
    type KostenData,
    type KostenRegel,
    type Maand,
} from "@/lib/marketingkosten";

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const datum = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Kosten als percentage van de omzet, alleen over maanden waarin de omzet bekend is. */
function procentVanOmzet(data: KostenData, maanden: Maand[]) {
    const omzet = omzetIn(data, maanden);
    if (omzet.length === 0) return undefined;
    const kosten = som(kostenIn(data, omzet)); // alleen maanden met omzet
    const totaalOmzet = som(omzet);
    return totaalOmzet ? (kosten / totaalOmzet) * 100 : undefined;
}

/** Offline en overige marketingkosten voor de gekozen periode (per hele maand). */
export default async function KostenOverzicht({ start, end, compare }: Period & { compare: Period | null }) {
    const data = await getKostenData();

    const maanden = maandenInPeriode(start, end);
    const vergelijkMaanden = compare ? maandenInPeriode(compare.start, compare.end) : null;

    const nu = kostenIn(data, maanden);
    const toen = vergelijkMaanden ? kostenIn(data, vergelijkMaanden) : null;
    const vorig = (filter: (r: KostenRegel) => boolean) => (toen ? som(toen.filter(filter)) : undefined);

    const ontbreekt = maandenZonderData(data, maanden);

    // kanalen zonder API: offline eerst, daarbinnen op bedrag
    const perKanaalNu = somPer(nu.filter(nietViaApi), (r) => r.kanaal);
    const perKanaalToen = toen ? somPer(toen.filter(nietViaApi), (r) => r.kanaal) : null;
    const offlineKanalen = new Set(data.kosten.filter(offline).map((r) => r.kanaal));
    const kanaalRows: BreakdownRow[] = Object.entries(perKanaalNu)
        .sort(([a, x], [b, y]) => Number(offlineKanalen.has(b)) - Number(offlineKanalen.has(a)) || y - x)
        .map(([kanaal, bedrag]) => ({
            key: kanaal,
            label: offlineKanalen.has(kanaal) ? `${kanaal} · offline` : kanaal,
            value: bedrag,
            previous: perKanaalToen ? (perKanaalToen[kanaal] ?? 0) : undefined,
        }));

    // categorieën: gekozen periode tegenover vergelijkingsperiode
    const catNu = somPer(nu, (r) => r.categorie);
    const catToen = toen ? somPer(toen, (r) => r.categorie) : null;
    const offlineCategorieen = new Set(data.kosten.filter(offline).map((r) => r.categorie));
    const categorieen = Object.keys({ ...catToen, ...catNu }).sort(
        (a, b) =>
            Number(offlineCategorieen.has(b)) - Number(offlineCategorieen.has(a)) || (catNu[b] ?? 0) - (catNu[a] ?? 0)
    );

    const label = periodeLabel(maanden);
    const vergelijkLabel = vergelijkMaanden ? periodeLabel(vergelijkMaanden) : null;

    return (
        <>
            <SectionHeading
                title="Offline & overige kosten"
                subtitle={`${label}${vergelijkLabel ? ` · vergeleken met ${vergelijkLabel}` : ""}${data.bijgewerkt ? ` · stand ${datum.format(new Date(data.bijgewerkt))}` : ""}`}
                icon={<EuroIcon />}
                accent="#003399"
            />

            {data.onbekendeKanalen.length > 0 && (
                <p className="mb-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-gray-900">
                    Nieuwe kanalen zonder indeling: {data.onbekendeKanalen.join(", ")}. Ze staan voorlopig onder
                    &quot;Overig (nieuw kanaal)&quot;. Voeg ze toe aan de lijst KANALEN in lib/kostenParser.ts.
                </p>
            )}

            {ontbreekt.length > 0 && (
                <p className="mb-4 rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-gray-900">
                    Voor {periodeLabel(ontbreekt)} zijn nog geen kosten ingevuld (laatste maand: {maandLabel(laatsteMaand(data))}).
                    Die maanden tellen als € 0.
                </p>
            )}

            <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                <KpiCard
                    label="Offline kosten"
                    value={som(nu.filter(offline))}
                    previous={vorig(offline)}
                    format="currency"
                    higherIsBetter={false}
                    icon={<EuroIcon />}
                />
                <KpiCard
                    label="Bureau, tools & overig"
                    value={som(nu.filter(overig))}
                    previous={vorig(overig)}
                    format="currency"
                    higherIsBetter={false}
                    icon={<EuroIcon />}
                />
                <KpiCard
                    label="Alle marketingkosten (incl. Meta & Google, volgens facturen)"
                    value={som(nu)}
                    previous={vorig(() => true)}
                    format="currency"
                    higherIsBetter={false}
                    icon={<EuroIcon />}
                />
                <KpiCard
                    label="Marketingkosten in % van de omzet"
                    value={procentVanOmzet(data, maanden) ?? 0}
                    previous={vergelijkMaanden ? procentVanOmzet(data, vergelijkMaanden) : undefined}
                    format="percent"
                    higherIsBetter={false}
                    icon={<EuroIcon />}
                />
            </div>

            <Section title={`Kosten per kanaal · ${label}`}>
                <BreakdownList rows={kanaalRows} color="#003399" />
                <p className="mt-3 text-xs text-gray-500">
                    Meta en Google Ads staan hier niet bij: die komen rechtstreeks uit de API&apos;s.
                </p>
            </Section>

            <Section title="Kosten per categorie">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-gray-500/30 text-left">
                                <th className="py-3 pr-4 font-medium text-gray-500">Categorie</th>
                                <th className="px-4 py-3 text-right font-semibold text-gray-900">{label}</th>
                                {vergelijkLabel && <th className="px-4 py-3 text-right font-semibold text-gray-900">{vergelijkLabel}</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-500/20">
                            {categorieen.map((categorie) => (
                                <tr key={categorie}>
                                    <td className="py-3 pr-4 text-gray-900">
                                        {categorie}
                                        {offlineCategorieen.has(categorie) && (
                                            <span className="ml-2 rounded bg-[#003399]/15 px-1.5 py-0.5 text-xs text-gray-500">offline</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-gray-900">
                                        {catNu[categorie] ? euro.format(catNu[categorie]) : <span className="text-gray-500">–</span>}
                                    </td>
                                    {catToen && (
                                        <td className="px-4 py-3 text-right tabular-nums text-gray-900">
                                            {catToen[categorie] ? euro.format(catToen[categorie]) : <span className="text-gray-500">–</span>}
                                        </td>
                                    )}
                                </tr>
                            ))}
                            <tr className="font-semibold">
                                <td className="py-3 pr-4 text-gray-900">Totaal</td>
                                <td className="px-4 py-3 text-right tabular-nums text-gray-900">{euro.format(som(nu))}</td>
                                {toen && <td className="px-4 py-3 text-right tabular-nums text-gray-900">{euro.format(som(toen))}</td>}
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p className="mt-3 text-xs text-gray-500">
                    De kosten staan per maand in het overzicht. Elke maand die (deels) in je periode valt, telt volledig mee.
                </p>
            </Section>
        </>
    );
}
