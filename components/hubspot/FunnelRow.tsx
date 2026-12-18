import { Fragment } from "react";
import KpiCard, { type Comparison } from "@/components/ui/KpiCard";
import { formatShare } from "@/lib/format";

export type FunnelStepCard = {
    label: string;
    value: number;
    icon: React.ReactNode;
    comparisons?: Comparison[];
};

/** Arrow between two steps with the share that made it to the next step. */
function Arrow({ from, to }: { from: number; to: number }) {
    return (
        <div className="flex items-center justify-center gap-1 py-1 text-xs tabular-nums text-gray-500 xl:flex-col xl:py-0">
            <svg viewBox="0 0 20 20" className="h-4 w-4 rotate-90 text-[#E8B84A] xl:rotate-0" aria-hidden="true">
                <path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-semibold text-gray-900">{from ? formatShare(to / from) : "–"}</span>
            <span className="sr-only">gaat door naar de volgende stap</span>
        </div>
    );
}

/** The journey as one row: large cards with the conversion to the next step in between. */
export default function FunnelRow({ steps }: { steps: FunnelStepCard[] }) {
    return (
        <div className="grid grid-cols-1 items-stretch gap-2 xl:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] xl:gap-3">
            {steps.map((s, i) => (
                <Fragment key={s.label}>
                    {i > 0 && <Arrow from={steps[i - 1].value} to={s.value} />}
                    <KpiCard size="large" label={s.label} value={s.value} format="number" icon={s.icon} comparisons={s.comparisons} />
                </Fragment>
            ))}
        </div>
    );
}