import { DAY, toNL, type ComparisonPeriod, type Period } from "@/lib/dates";
import SourceSummary from "@/components/loading/SourceSummary";

function days(p: Period) {
    return Math.round((p.end.getTime() - p.start.getTime()) / DAY) + 1;
}

function durationText(p: Period) {
    const n = days(p);
    return `${n} ${n === 1 ? "dag" : "dagen"}`;
}

/**
 * The period of the page as a line of text. Hidden on screen: the date button in the tab bar already shows it.
 * It stays in the page for the PDF, which puts this text in its header (PdfButton reads [data-pdf-period]).
 */
export default function PeriodCard({
    period,
    compare,
    comparisons = compare ? [{ ...compare, label: "vergelijkingsperiode" }] : [],
}: {
    period: Period;
    /** One comparison period (older pages). Use `comparisons` for several. */
    compare?: Period | null;
    comparisons?: ComparisonPeriod[];
}) {
    return (
        <>
            {/* the loading lines as they ended; only visible with the toggle "Laadtijden" in the tab bar */}
            <SourceSummary />
            <div data-pdf-period hidden className="col-span-full flex w-full basis-full flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
                <p className="whitespace-nowrap">
                    <span className="font-semibold text-gray-900">
                        {toNL(period.start)} – {toNL(period.end)}
                    </span>
                    <span className="text-gray-500"> · {durationText(period)}</span>
                </p>

                {comparisons.length > 0 && (
                    <p className="text-gray-500">
                        Vergeleken met{" "}
                        {comparisons.map((c, i) => (
                            <span key={c.label} className="whitespace-nowrap">
                                {i > 0 && " en "}
                                <span className="text-gray-400">
                                    {toNL(c.start)} – {toNL(c.end)}
                                </span>
                                {days(c) !== days(period) && <span className="text-amber-500"> ({durationText(c)})</span>}
                            </span>
                        ))}
                    </p>
                )}
            </div>
        </>
    );
}
