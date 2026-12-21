import Flag from "@/components/ui/Flag";
import { formatNumber, formatShare } from "@/lib/format";

const NAMES: Record<string, string> = { DE: "Duitsland", NL: "Nederland", BE: "België", onbekend: "Onbekend" };
const ORDER = ["DE", "NL", "BE", "onbekend"];

/**
 * Where a number comes from, per country, as a few small rows at the bottom of a card:
 * flag, name, count, share and a thin bar. Countries with 0 are left out.
 */
export default function CountrySplit({ values }: { values: Record<string, number> }) {
    const rows = ORDER.filter((code) => (values[code] ?? 0) > 0).map((code) => ({ code, value: values[code] }));
    const total = rows.reduce((sum, r) => sum + r.value, 0);
    if (total === 0) return null;

    return (
        <ul className="flex flex-col gap-1.5 border-t border-white/10 pt-3 text-xs" aria-label="Verdeling per land">
            {rows.map((r) => (
                <li key={r.code} className="grid grid-cols-[1.25rem_1fr_auto_2.75rem] items-center gap-2">
                    <span className="flex h-3 w-5 items-center">
                        {r.code === "onbekend" ? <span className="h-3 w-5 rounded-sm bg-gray-500/50" /> : <Flag code={r.code} />}
                    </span>
                    <span className="relative h-4">
                        <span className="absolute inset-y-0 left-0 rounded-sm bg-white/10" style={{ width: `${(r.value / total) * 100}%` }} />
                        <span className="relative pl-1 leading-4 text-gray-500">{NAMES[r.code] ?? r.code}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-gray-900">{formatNumber(r.value)}</span>
                    <span className="text-right tabular-nums text-gray-500">{formatShare(r.value / total)}</span>
                </li>
            ))}
        </ul>
    );
}