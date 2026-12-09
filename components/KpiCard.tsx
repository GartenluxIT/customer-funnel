type Format = "currency" | "number" | "percent" | "duration";

const formatters: Record<Format, (v: number) => string> = {
    currency: (v) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(v),
    number: (v) => new Intl.NumberFormat("nl-NL").format(v),
    percent: (v) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 }).format(v) + "%",
    duration: (v) => `${Math.floor(v / 60)}m ${String(Math.round(v % 60)).padStart(2, "0")}s`,
};

type Props = {
    label: string;
    value: number;
    previous?: number;
    format: Format;
    higherIsBetter?: boolean;
    icon: React.ReactNode;
};

export default function KpiCard({ label, value, previous, format, higherIsBetter = true, icon }: Props) {
    const fmt = formatters[format];
    const change = previous ? (value - previous) / previous : null;

    let color = "text-gray-500";
    if (change) color = (change > 0) === higherIsBetter ? "text-emerald-600" : "text-red-600";

    const changeText =
        change === null
            ? "geen vergelijking"
            : `${change > 0 ? "+" : ""}${new Intl.NumberFormat("nl-NL", { style: "percent", maximumFractionDigits: 2 }).format(change)}`;

    return (
        <div className="flex items-center gap-5 rounded-sm bg-surface px-6 py-5 shadow-sm">
            <div className="h-16 w-16 shrink-0">{icon}</div>
            <div className="flex min-w-0 flex-col">
                <span className="truncate text-base font-medium text-gray-900">{label}</span>
                <span className="text-3xl font-medium tracking-tight text-gray-900">{fmt(value)}</span>
                {previous !== undefined && (
                    <span className={`text-xs font-medium ${color}`}>
                        {changeText} ({fmt(previous)})
                    </span>
                )}
            </div>
        </div>
    );
}