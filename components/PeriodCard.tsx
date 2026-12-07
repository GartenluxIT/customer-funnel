import { DAY, toNL, type Period } from "@/lib/dates";

function days(p: Period) {
    return Math.round((p.end.getTime() - p.start.getTime()) / DAY) + 1; // begin- en einddag tellen mee
}

function durationText(p: Period) {
    const n = days(p);
    return `${n} ${n === 1 ? "dag" : "dagen"}`;
}

export default function PeriodCard({ period, compare }: { period: Period; compare: Period | null }) {
    return (
        <div className="rounded-sm bg-surface px-6 py-5 shadow-sm">
            <h2 className="mb-2 text-xl font-semibold text-gray-900">Periode</h2>

            <div className="grid grid-cols-1 gap-x-12 gap-y-3 text-sm font-medium text-gray-900 sm:grid-cols-2">
                <div>
                    <p>{toNL(period.start)} - {toNL(period.end)}</p>
                    <p>Duur: {durationText(period)}</p>
                </div>

                {compare && (
                    <div>
                        <p>Vergeleken met:</p>
                        <p>{toNL(compare.start)} - {toNL(compare.end)}</p>
                        {days(compare) !== days(period) && (
                            <p className="text-amber-600">Let op: {durationText(compare)}</p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}