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
    /** Reden waarom er voor deze periode geen data is. Gezet → kaartje toont "Niet beschikbaar". */
    unavailable?: string;
    /** Reden waarom er voor de vergelijkingsperiode geen data is. */
    previousUnavailable?: string;
    /** Toelichting als de waarde maar een deel van de periode dekt. */
    note?: string;
};

export default function KpiCard({
    label,
    value,
    previous,
    format,
    higherIsBetter = true,
    icon,
    unavailable,
    previousUnavailable,
    note,
}: Props) {
    if (unavailable) {
        return (
            <div className="flex items-center gap-5 rounded-sm border border-dashed border-gray-500/50 bg-surface/40 px-6 py-5">
                <div className="h-16 w-16 shrink-0 opacity-40 grayscale">{icon}</div>
                <div className="flex min-w-0 flex-col">
                    <span className="truncate text-base font-medium text-gray-500">{label}</span>
                    <span className="flex items-center gap-2 text-2xl font-medium text-gray-500">
                        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" aria-hidden="true">
                            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
                            <path d="M5 15 L15 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        Niet beschikbaar
                    </span>
                    <span className="text-xs text-amber-500">{unavailable}</span>
                </div>
            </div>
        );
    }

    const fmt = formatters[format] ?? formatters.number;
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
                {note && <span className="text-xs text-amber-500">{note}</span>}
                {previousUnavailable ? (
                    <span className="text-xs text-amber-500">Vergelijking niet beschikbaar: {previousUnavailable}</span>
                ) : (
                    previous !== undefined && (
                        <span className={`text-xs font-medium ${color}`}>
                            {changeText} ({fmt(previous)})
                        </span>
                    )
                )}
            </div>
        </div>
    );
}
