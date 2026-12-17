import { CARD } from "@/lib/styles";
import { DAY, toNL, type ComparisonPeriod, type Period } from "@/lib/dates";

function days(p: Period) {
    return Math.round((p.end.getTime() - p.start.getTime()) / DAY) + 1;
}

function durationText(p: Period) {
    const n = days(p);
    return `${n} ${n === 1 ? "dag" : "dagen"}`;
}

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
        <div className={`px-6 py-5 ${CARD}`}>
            <h2 className="mb-2 text-xl font-semibold text-gray-900">Periode</h2>

            <div className="grid grid-cols-1 gap-x-12 gap-y-3 text-sm font-medium text-gray-900 sm:grid-cols-2">
                <div>
                    <p>
                        {toNL(period.start)} - {toNL(period.end)}
                    </p>
                    <p>Duur: {durationText(period)}</p>
                </div>

                {comparisons.length > 0 && (
                    <div>
                        <p>Vergeleken met:</p>
                        {comparisons.map((c) => (
                            <p key={c.label}>
                                {toNL(c.start)} - {toNL(c.end)}
                                {days(c) !== days(period) && <span className="text-amber-600"> · {durationText(c)}</span>}
                            </p>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
