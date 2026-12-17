import { CARD, CARD_UNAVAILABLE, HOVER } from "@/lib/styles";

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
    /** Several comparisons below each other, e.g. previous month and previous year. Replaces `previous`. */
    comparisons?: Comparison[];
};

export type Comparison = { label: string; value?: number; unavailable?: string };

function compareChange(value: number, previous: number | undefined, higherIsBetter: boolean) {
    const change = previous ? (value - previous) / previous : null;
    let color = "text-gray-500";
    if (change) color = (change > 0) === higherIsBetter ? "text-emerald-600" : "text-red-600";
    const text =
        change === null
            ? "geen vergelijking"
            : `${change > 0 ? "+" : ""}${new Intl.NumberFormat("nl-NL", { style: "percent", maximumFractionDigits: 1 }).format(change)}`;
    return { color, text };
}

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
    comparisons,
}: Props) {
    // small icon next to the label: it says which channel and what is measured, the number does the talking
    const header = (muted: boolean) => (
        <div className="flex min-w-0 items-center gap-2">
            <span className={`h-6 w-6 shrink-0 ${muted ? "opacity-40 grayscale" : ""}`}>{icon}</span>
            <span className="truncate text-sm font-medium text-gray-500" title={label}>
                {label}
            </span>
        </div>
    );

    if (unavailable) {
        return (
            <div className={`flex flex-col gap-2 px-5 py-4 ${CARD_UNAVAILABLE}`}>
                {header(true)}
                <span className="flex items-center gap-2 text-lg font-medium text-gray-500">
                    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
                        <path d="M5 15 L15 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                    Niet beschikbaar
                </span>
                <span className="text-xs text-amber-500">{unavailable}</span>
            </div>
        );
    }

    const fmt = formatters[format] ?? formatters.number;
    const single = compareChange(value, previous, higherIsBetter);

    return (
        <div className={`flex flex-col gap-2 px-5 py-4 ${CARD} ${HOVER}`}>
            {header(false)}
            <span className="text-3xl font-semibold tracking-tight tabular-nums text-gray-900">{fmt(value)}</span>
            {note && <span className="text-xs text-amber-500">{note}</span>}

            {comparisons ? (
                <span className="flex flex-col gap-0.5 text-xs tabular-nums">
                    {comparisons.map((v) => {
                        if (v.unavailable || v.value === undefined) {
                            return (
                                <span key={v.label} className="text-gray-500">
                                    {v.label}: niet beschikbaar
                                </span>
                            );
                        }
                        const w = compareChange(value, v.value, higherIsBetter);
                        return (
                            <span key={v.label}>
                                <span className="text-gray-500">{v.label}: </span>
                                <span className={`font-medium ${w.color}`}>{w.text}</span>
                                <span className="text-gray-500"> ({fmt(v.value)})</span>
                            </span>
                        );
                    })}
                </span>
            ) : previousUnavailable ? (
                <span className="text-xs text-amber-500">Vergelijking niet beschikbaar: {previousUnavailable}</span>
            ) : (
                previous !== undefined && (
                    <span className="text-xs tabular-nums">
                        <span className={`font-medium ${single.color}`}>{single.text}</span>
                        <span className="text-gray-500"> ({fmt(previous)})</span>
                    </span>
                )
            )}
        </div>
    );
}