import { CARD, HOVER, STATUS_BAD, STATUS_GOOD, STATUS_WARNING, TEXT_LABEL, TEXT_META, TEXT_VALUE } from "@/lib/styles";
import { formatEuro, formatNumber, formatShare } from "@/lib/format";

/**
 * atLeast: more is better (leads, appointments).
 * budget: should land close to the budget; far over is bad, far under is a warning (money left unused).
 * atMost: a ceiling (max cost per appointment).
 */
export type TargetKind = "atLeast" | "budget" | "atMost";

type Status = { label: string; colour: string; symbol: "check" | "alert" | "cross" };

function status(kind: TargetKind, value: number, target: number): Status {
    const r = value / target;
    if (kind === "atLeast") {
        if (r >= 1) return { label: "Op koers", colour: STATUS_GOOD, symbol: "check" };
        if (r >= 0.9) return { label: "Iets achter", colour: STATUS_WARNING, symbol: "alert" };
        return { label: "Achter", colour: STATUS_BAD, symbol: "cross" };
    }
    if (kind === "atMost") {
        if (r <= 1) return { label: "Binnen de grens", colour: STATUS_GOOD, symbol: "check" };
        if (r <= 1.1) return { label: "Net erboven", colour: STATUS_WARNING, symbol: "alert" };
        return { label: "Te duur", colour: STATUS_BAD, symbol: "cross" };
    }
    if (r > 1.05) return { label: "Boven budget", colour: STATUS_BAD, symbol: "cross" };
    if (r < 0.9) return { label: "Onder budget", colour: STATUS_WARNING, symbol: "alert" };
    return { label: "Op koers", colour: STATUS_GOOD, symbol: "check" };
}

function StatusIcon({ symbol }: { symbol: Status["symbol"] }) {
    return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
            {symbol === "check" && <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            {symbol === "alert" && <path d="M8 3.5v5.5M8 12v.1" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
            {symbol === "cross" && <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        </svg>
    );
}

/**
 * A number against its target: the value, the target, a bar with a mark at 100% and a status.
 * With `projected` (month to date) the status judges the expected month end, not the days so far.
 */
export default function TargetCard({
    label,
    value,
    target,
    projected,
    kind,
    format,
}: {
    label: string;
    value: number;
    target?: number;
    /** Expected value at the end of the month, at the current pace. */
    projected?: number;
    kind: TargetKind;
    format: "number" | "currency";
}) {
    const fmt = format === "currency" ? formatEuro : formatNumber;
    const judged = projected ?? value;

    return (
        <div className={`flex flex-col gap-2 px-5 py-4 ${CARD} ${HOVER}`}>
            <span className={`truncate ${TEXT_LABEL}`} title={label}>
                {label}
            </span>
            <span className={TEXT_VALUE}>{fmt(value)}</span>

            {target === undefined || target === 0 ? (
                <span className={TEXT_META}>Geen doel ingevuld</span>
            ) : (
                (() => {
                    const s = status(kind, judged, target);
                    // bar runs to 150% of the target, with a mark at 100%
                    const width = Math.min(judged / target, 1.5) / 1.5;
                    return (
                        <>
                            <div className="relative mt-1 h-1.5 rounded-full bg-white/10" aria-hidden="true">
                                <div className="h-full rounded-full" style={{ width: `${width * 100}%`, backgroundColor: s.colour }} />
                                <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-white/60" style={{ left: `${(1 / 1.5) * 100}%` }} />
                            </div>
                            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${TEXT_META}`}>
                                <span className="inline-flex items-center gap-1 font-semibold" style={{ color: s.colour }}>
                                    <StatusIcon symbol={s.symbol} />
                                    {s.label}
                                </span>
                                <span className="tabular-nums">
                                    {formatShare(judged / target)} van {kind === "atMost" ? "max" : kind === "budget" ? "budget" : "doel"}{" "}
                                    {fmt(target)}
                                </span>
                            </div>
                            {projected !== undefined && (
                                <span className={`tabular-nums ${TEXT_META}`}>Verwacht eind maand: {fmt(projected)} (dat telt voor de status)</span>
                            )}
                        </>
                    );
                })()
            )}
        </div>
    );
}