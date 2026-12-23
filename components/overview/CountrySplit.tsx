import Flag from "@/components/ui/Flag";
import { formatEuro, formatNumber, formatShare } from "@/lib/format";

const NAMES: Record<string, string> = {
    DE: "Duitsland",
    NL: "Nederland",
    BE: "België",
    overig: "Overige landen",
    onbekend: "Onbekend",
};
const ORDER = ["DE", "NL", "BE", "overig", "onbekend"];

/**
 * Where a number comes from, per country, as a few small rows at the bottom of a card.
 * - "share" (counts and amounts): count per country, its share of the total, bar = share.
 * - "value" (rates such as cost per lead): the rate per country, bar = relative to the highest.
 * Countries without data are left out.
 */
export default function CountrySplit({
    values,
    mode = "share",
    format = "number",
}: {
    values?: Record<string, number | undefined>;
    mode?: "share" | "value";
    format?: "number" | "currency";
}) {
    if (!values) return null;
    const rows = ORDER.filter((code) => (values[code] ?? 0) > 0).map((code) => ({ code, value: values[code]! }));
    if (rows.length === 0) return null;

    const total = rows.reduce((sum, r) => sum + r.value, 0);
    const max = Math.max(...rows.map((r) => r.value));
    const fmt = format === "currency" ? formatEuro : formatNumber;

    return (
        <ul className="flex flex-col gap-1.5 border-t border-white/10 pt-3 text-xs" aria-label="Verdeling per land">
            {rows.map((r) => (
                <li
                    key={r.code}
                    className={`grid items-center gap-2 ${mode === "share" ? "grid-cols-[1.25rem_1fr_auto_2.75rem]" : "grid-cols-[1.25rem_1fr_auto]"}`}
                >
                    <span className="flex h-3 w-5 items-center">
                        {["DE", "NL", "BE"].includes(r.code) ? <Flag code={r.code} /> : <span className="h-3 w-5 rounded-sm bg-gray-500/50" />}
                    </span>
                    <span className="relative h-4">
                        <span
                            className="absolute inset-y-0 left-0 rounded-sm bg-white/10"
                            style={{ width: `${(r.value / (mode === "share" ? total : max)) * 100}%` }}
                        />
                        <span className="relative pl-1 leading-4 text-gray-500">{NAMES[r.code] ?? r.code}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-gray-900">{fmt(r.value)}</span>
                    {mode === "share" && <span className="text-right tabular-nums text-gray-500">{formatShare(r.value / total)}</span>}
                </li>
            ))}
        </ul>
    );
}