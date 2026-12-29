import { formatChange, formatEuro, formatEuroExact, formatNumber, formatShare } from "@/lib/format";
import { BADGE, BADGE_BAD, BADGE_GOOD, BADGE_NEUTRAL } from "@/lib/styles";

export type BreakdownRow = {
    key: string;
    label: string;
    value: number;
    previous?: number;
    icon?: React.ReactNode;
};

/**
 * A list of rows with a bar for the size of each. The bar is always the accent gold, like every bar chart of
 * one series in the dashboard (afspraken per instroomweek, snelheid van opvolgen). Channel colours are for
 * telling channels apart, not for size.
 */
export default function BreakdownList({
    rows,
    emptyText = "Geen leads in deze periode.",
    format = "number",
    higherIsBetter = true,
}: {
    rows: BreakdownRow[];
    emptyText?: string;
    /** "currency": € sign, cents only under € 100. "currencyExact": always with cents. */
    format?: "number" | "currency" | "currencyExact";
    /** false for costs: then a rise is shown in red. */
    higherIsBetter?: boolean;
}) {
    const total = rows.reduce((sum, r) => sum + r.value, 0);
    const max = Math.max(1, ...rows.map((r) => r.value));
    const fmt = format === "currencyExact" ? formatEuroExact : format === "currency" ? formatEuro : formatNumber;

    if (rows.length === 0) {
        return <p className="text-sm text-gray-500">{emptyText}</p>;
    }

    return (
        <ul className="divide-y divide-white/10">
            {rows.map((r) => {
                const change = r.previous ? (r.value - r.previous) / r.previous : null;
                const tone = !change ? BADGE_NEUTRAL : (change > 0) === higherIsBetter ? BADGE_GOOD : BADGE_BAD;

                return (
                    <li key={r.key} className="py-3">
                        <div className="flex items-center gap-3 text-sm">
                            {r.icon && <span className="flex h-5 w-7 shrink-0 items-center">{r.icon}</span>}
                            <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{r.label}</span>
                            {r.previous !== undefined && (
                                <span className={`${BADGE} ${tone}`}>
                                    {change === null ? "–" : `${change > 0 ? "+" : "−"}${formatChange(change)}`}
                                </span>
                            )}
                            {/* fixed-width columns with tabular figures, so share and value line up in every row */}
                            <span className="w-14 shrink-0 text-right text-xs tabular-nums text-gray-500">
                                {total ? formatShare(r.value / total) : "0%"}
                            </span>
                            <span className="w-32 shrink-0 whitespace-nowrap text-right text-base font-semibold tabular-nums text-gray-900">
                                {fmt(r.value)}
                            </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(r.value / max) * 100}%` }} />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}