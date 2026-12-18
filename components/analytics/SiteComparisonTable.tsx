import { formatNumber } from "@/lib/format";
type Column = { key: string; naam: string };

const nf = new Intl.NumberFormat("nl-NL");

export default function SiteComparisonTable({
    columns,
    data,
    topN = 15,
}: {
    columns: Column[];
    data: Record<string, Record<string, number>>; // site → rij → waarde
    topN?: number;
}) {
    // alle rijen van alle sites, gesorteerd op totaal
    const totals: Record<string, number> = {};
    for (const col of columns) {
        for (const [row, value] of Object.entries(data[col.key] ?? {})) {
            totals[row] = (totals[row] ?? 0) + value;
        }
    }
    const rows = Object.entries(totals)
        .sort(([, a], [, b]) => b - a)
        .slice(0, topN)
        .map(([row]) => row);

    if (rows.length === 0) {
        return <p className="text-sm text-gray-500">Geen data in deze periode.</p>;
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b border-gray-500/30 text-left">
                        <th className="py-3 pr-4 font-medium text-gray-500">Bron / medium</th>
                        {columns.map((col) => (
                            <th key={col.key} className="px-4 py-3 text-right font-semibold text-gray-900">
                                {col.naam}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-500/20">
                    {rows.map((row) => (
                        <tr key={row}>
                            <td className="py-3 pr-4 text-gray-900">{row}</td>
                            {columns.map((col) => {
                                const value = data[col.key]?.[row];
                                return (
                                    <td key={col.key} className="px-4 py-3 text-right tabular-nums text-gray-900">
                                        {value === undefined ? <span className="text-gray-500">–</span> : formatNumber(value)}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}