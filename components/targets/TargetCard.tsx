import { CARD, HOVER, TEXT_LABEL, TEXT_META, TEXT_VALUE } from "@/lib/styles";
import StatusLabel, { statusColour, type StatusLevel } from "@/components/ui/StatusLabel";
import { formatEuro, formatNumber, formatShare } from "@/lib/format";

/**
 * atLeast: more is better (leads, appointments).
 * budget: should land close to the budget; far over is bad, far under is a warning (money left unused).
 * atMost: a ceiling (max cost per appointment).
 */
export type TargetKind = "atLeast" | "budget" | "atMost";

type Status = { label: string; level: StatusLevel };

function status(kind: TargetKind, value: number, target: number): Status {
    const r = value / target;
    if (kind === "atLeast") {
        if (r >= 1) return { label: "Op koers", level: "good" };
        if (r >= 0.9) return { label: "Iets achter", level: "warning" };
        return { label: "Achter", level: "bad" };
    }
    if (kind === "atMost") {
        if (r <= 1) return { label: "Binnen de grens", level: "good" };
        if (r <= 1.1) return { label: "Net erboven", level: "warning" };
        return { label: "Te duur", level: "bad" };
    }
    if (r > 1.05) return { label: "Boven budget", level: "bad" };
    if (r < 0.9) return { label: "Onder budget", level: "warning" };
    return { label: "Op koers", level: "good" };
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
                                <div className="h-full rounded-full" style={{ width: `${width * 100}%`, backgroundColor: statusColour(s.level) }} />
                                <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-white/60" style={{ left: `${(1 / 1.5) * 100}%` }} />
                            </div>
                            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${TEXT_META}`}>
                                <StatusLabel level={s.level}>{s.label}</StatusLabel>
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