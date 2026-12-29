import { formatChange, formatDuration, formatEuro, formatEuroExact, formatNumber, formatPercent } from "@/lib/format";
import {
    TEXT_LABEL,
    TEXT_META,
    TEXT_VALUE,
    TEXT_VALUE_LARGE,
    BADGE, BADGE_BAD, BADGE_GOOD, BADGE_NEUTRAL, CARD, CARD_HIGHLIGHT, CARD_UNAVAILABLE, HOVER
} from "@/lib/styles";

/** "currencyExact": always with cents (cost overview); "currency": cents only under € 100. */
type Format = "currency" | "currencyExact" | "number" | "percent" | "duration";

const formatters: Record<Format, (v: number) => string> = {
    currency: formatEuro,
    currencyExact: formatEuroExact,
    number: formatNumber,
    percent: formatPercent,
    duration: formatDuration,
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
    /** "large" for the summary row at the top of a page: bigger number, brighter card. */
    size?: "default" | "large";
    /** Extra content at the bottom of the card, e.g. a sparkline. */
    children?: React.ReactNode;
};

export type Comparison = { label: string; value?: number; unavailable?: string };

/** Change against an earlier value as a small badge: the arrow shows the direction, the colour whether that is good. */
function ChangeBadge({ value, previous, higherIsBetter }: { value: number; previous?: number; higherIsBetter: boolean }) {
    // no badge when either value cannot be calculated (NaN, e.g. cost per conversion without conversions)
    const change = previous && Number.isFinite(previous) && Number.isFinite(value) ? (value - previous) / previous : null;
    if (change === null) return <span className={`${BADGE} ${BADGE_NEUTRAL}`}>–</span>;

    const tone = change === 0 ? BADGE_NEUTRAL : (change > 0) === higherIsBetter ? BADGE_GOOD : BADGE_BAD;
    const text = formatChange(change);
    return (
        <span className={`${BADGE} ${tone}`}>
            {change !== 0 && (
                <svg viewBox="0 0 10 10" className={`h-2.5 w-2.5 ${change < 0 ? "rotate-180" : ""}`} aria-hidden="true">
                    <path d="M5 1.5 9 7.5H1z" fill="currentColor" />
                </svg>
            )}
            <span className="sr-only">{change > 0 ? "gestegen met" : "gedaald met"} </span>
            {text}
        </span>
    );
}

/**
 * "vs vorige maand" → "vorige maand": the badge already says it is a comparison.
 * "vs vergelijkingsperiode" (a page that does not say which one) → "vergelijking": it can be the previous period
 * or the same period last year, so "vorige periode" would be wrong half of the time.
 */
const shortLabel = (label: string) => label.replace(/^vs\.?\s+/i, "").replace(/^vergelijkingsperiode$/, "vergelijking");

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
    size = "default",
    children,
}: Props) {
    const large = size === "large";
    // small icon next to the label: it says which channel and what is measured, the number does the talking
    const header = (muted: boolean) => (
        <div className="flex min-w-0 items-center gap-2">
            <span className={`h-6 w-6 shrink-0 ${muted ? "opacity-40 grayscale" : ""}`}>{icon}</span>
            <span className={`truncate ${TEXT_LABEL}`} title={label}>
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

    // a value that cannot be calculated (NaN: a cost per conversion without conversions) shows as "–", not as € 0,00
    const fmt = (v: number) => (Number.isFinite(v) ? (formatters[format] ?? formatters.number)(v) : "–");

    /** Comparisons sit to the right of the number, so the width of the card is used and the card stays low. */
    const comparisonBlock = comparisons ? (
        <div className={`ml-auto flex min-w-0 flex-col items-end gap-1 text-right ${TEXT_META}`}>
            {comparisons.map((v) => (
                <span key={v.label} className="flex max-w-full items-center justify-end gap-2">
                    <span className="truncate">
                        {shortLabel(v.label)}
                        {v.value !== undefined && !v.unavailable && <span className="tabular-nums"> {fmt(v.value)}</span>}
                    </span>
                    {v.unavailable || v.value === undefined ? (
                        <span className={`${BADGE} ${BADGE_NEUTRAL}`}>n.b.</span>
                    ) : (
                        <ChangeBadge value={value} previous={v.value} higherIsBetter={higherIsBetter} />
                    )}
                </span>
            ))}
        </div>
    ) : previousUnavailable ? (
        <span className="text-right text-xs text-amber-500">Vergelijking niet beschikbaar: {previousUnavailable}</span>
    ) : previous !== undefined ? (
        <span className={`flex items-center justify-end gap-2 ${TEXT_META}`}>
            <span className="tabular-nums">vergelijking {fmt(previous)}</span>
            <ChangeBadge value={value} previous={previous} higherIsBetter={higherIsBetter} />
        </span>
    ) : null;

    return (
        <div className={`flex flex-col gap-1.5 ${large ? `px-5 py-4 ${CARD_HIGHLIGHT}` : `px-4 py-3.5 ${CARD}`} ${HOVER}`}>
            {header(false)}
            {/* number left, comparisons right; on a narrow card the comparisons wrap below the number */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className={`shrink-0 ${large ? TEXT_VALUE_LARGE : TEXT_VALUE}`}>{fmt(value)}</span>
                {comparisonBlock}
            </div>
            {note && <span className="text-xs text-amber-500">{note}</span>}
            {children && <div className="mt-auto pt-2">{children}</div>}
        </div>
    );
}