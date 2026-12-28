import type { Verdeling as Data } from "@/lib/google/google-ads";
import { formatNumber, formatShare } from "@/lib/format";

// Categorische kleuren in vaste volgorde, gecontroleerd op kleurenblindheid tegen het donkere oppervlak (#243A5C).
const KLEUREN = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"];

const getal = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 });
const procent = new Intl.NumberFormat("nl-NL", { style: "percent", maximumFractionDigits: 1 });

/**
 * Verdeling van één totaal over een paar delen: een dunne gesegmenteerde balk
 * met daaronder per deel een kleurvlak, de naam, het aantal en het aandeel.
 */
export default function Verdeling({ data, eenheid = "conversies" }: { data: Data; eenheid?: string }) {
    const totaal = data.reduce((som, d) => som + d.conversies, 0);

    if (totaal === 0) {
        return <p className="text-sm text-gray-500">Geen {eenheid} in deze periode.</p>;
    }

    // meer dan 6 delen: de rest samenvoegen tot "Overig", zodat geen kleur zich herhaalt
    const delen =
        data.length <= KLEUREN.length
            ? data
            : [
                ...data.slice(0, KLEUREN.length - 1),
                { naam: "Overig", conversies: data.slice(KLEUREN.length - 1).reduce((s, d) => s + d.conversies, 0) },
            ];

    return (
        <div>
            <div className="mb-4 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`Verdeling van ${formatNumber(totaal)} ${eenheid}`}>
                {delen.map((d, i) => (
                    <div
                        key={d.naam}
                        title={`${d.naam}: ${formatNumber(d.conversies)} (${formatShare(d.conversies / totaal)})`}
                        style={{ width: `${(d.conversies / totaal) * 100}%`, backgroundColor: KLEUREN[i] }}
                    />
                ))}
            </div>

            <ul className="divide-y divide-gray-500/20 text-sm">
                {delen.map((d, i) => (
                    <li key={d.naam} className="flex items-center gap-3 py-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: KLEUREN[i] }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate text-gray-900">{d.naam}</span>
                        <span className="tabular-nums font-semibold text-gray-900">{formatNumber(d.conversies)}</span>
                        <span className="w-14 text-right tabular-nums text-gray-500">{formatShare(d.conversies / totaal)}</span>
                    </li>
                ))}
                <li className="flex items-center gap-3 py-2 font-semibold">
                    <span className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="flex-1 text-gray-900">Totaal</span>
                    <span className="tabular-nums text-gray-900">{formatNumber(totaal)}</span>
                    <span className="w-14" />
                </li>
            </ul>
        </div>
    );
}
