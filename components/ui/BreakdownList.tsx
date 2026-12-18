import { formatNumber, formatShare } from "@/lib/format";

export type BreakdownRow = {
    key: string;
    label: string;
    value: number;
    previous?: number;
    icon?: React.ReactNode;
};

const nf = new Intl.NumberFormat("nl-NL");
const pf = new Intl.NumberFormat("nl-NL", { style: "percent", maximumFractionDigits: 1 });

export default function BreakdownList({
    rows,
    color = "#FF7A59",
    emptyText = "Geen leads in deze periode.",
}: { rows: BreakdownRow[]; color?: string; emptyText?: string }) {
    const total = rows.reduce((sum, r) => sum + r.value, 0);
    const max = Math.max(1, ...rows.map((r) => r.value));

    if (rows.length === 0) {
        return <p className="text-sm text-gray-500">{emptyText}</p>;
    }

    return (
        <ul className="divide-y divide-gray-500/20">
            {rows.map((r) => {
                const change = r.previous ? (r.value - r.previous) / r.previous : null;
                const changeColor = !change ? "text-gray-500" : change > 0 ? "text-emerald-500" : "text-red-500";

                return (
                    <li key={r.key} className="py-3">
                        <div className="flex items-center gap-3 text-sm">
                            {r.icon && <span className="flex h-5 w-7 shrink-0 items-center">{r.icon}</span>}
                            <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{r.label}</span>
                            {r.previous !== undefined && (
                                <span className={`text-xs font-medium ${changeColor}`}>
                                    {change === null ? "–" : `${change > 0 ? "+" : ""}${formatShare(change)}`}
                                </span>
                            )}
                            <span className="w-12 text-right text-xs text-gray-500">{total ? formatShare(r.value / total) : "0%"}</span>
                            <span className="w-12 text-right text-base font-semibold text-gray-900">{formatNumber(r.value)}</span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-500/20">
                            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, backgroundColor: color }} />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}