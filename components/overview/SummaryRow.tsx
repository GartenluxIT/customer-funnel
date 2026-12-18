import type { Kerncijfers } from "@/lib/kerncijfers";
import type { ComparisonPeriod } from "@/lib/dates";
import KpiCard from "@/components/ui/KpiCard";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";

const GOLD = "#E8B84A";
const NAVY = "#1E3A8A";

type SummaryDef = {
    label: string;
    icon: MetricSoort;
    format: "number" | "currency";
    higherIsBetter: boolean;
    value: (k: Kerncijfers) => number;
};

const adLeads = (k: Kerncijfers) => k.metaLeads + k.googleAdsLeads;

/** The four numbers that answer "how are we doing?". Change the list here to show other headlines. */
const SUMMARY: SummaryDef[] = [
    { label: "Leads uit advertenties", icon: "conversies", format: "number", higherIsBetter: true, value: adLeads },
    { label: "Showroombezoekers", icon: "winkel", format: "number", higherIsBetter: true, value: (k) => k.showroombezoekers },
    { label: "Online marketingkosten", icon: "kosten", format: "currency", higherIsBetter: false, value: (k) => k.onlineSpend },
    {
        label: "Kosten per lead (online)",
        icon: "kostenPerConversie",
        format: "currency",
        higherIsBetter: false,
        value: (k) => (adLeads(k) ? k.onlineSpend / adLeads(k) : 0),
    },
];

/** Headline row at the top of the overview: larger cards, the details follow in the sections below. */
export default function SummaryRow({
    current,
    previous,
    comparisons,
}: {
    current: Kerncijfers;
    /** Key figures per comparison period, in the same order as `comparisons`. */
    previous: Kerncijfers[];
    comparisons: ComparisonPeriod[];
}) {
    return (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SUMMARY.map((s) => (
                <KpiCard
                    key={s.label}
                    size="large"
                    label={s.label}
                    value={s.value(current)}
                    format={s.format}
                    higherIsBetter={s.higherIsBetter}
                    icon={<MetricIcon soort={s.icon} color={NAVY} symbolColor={GOLD} />}
                    comparisons={
                        comparisons.length > 0
                            ? comparisons.map((c, i) => ({ label: c.label, value: s.value(previous[i]) }))
                            : undefined
                    }
                />
            ))}
        </div>
    );
}