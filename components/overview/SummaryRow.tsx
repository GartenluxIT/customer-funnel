import { Suspense } from "react";
import type { Kerncijfers } from "@/lib/metrics/kerncijfers";
import { toISO, type ComparisonPeriod } from "@/lib/dates";
import { getTrend, type TrendFigures } from "@/lib/metrics/trend";
import { formatEuro, formatNumber } from "@/lib/format";
import KpiCard from "@/components/ui/KpiCard";
import Sparkline, { SparklineSkeleton } from "@/components/ui/Sparkline";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";

const GOLD = "#E8B84A";
const NAVY = "#1E3A8A";

type SummaryDef = {
    label: string;
    icon: MetricSoort;
    format: "number" | "currency";
    higherIsBetter: boolean;
    /** "sum" figures are shown per day in the sparkline, so a short last slice does not look like a dip. */
    kind: "sum" | "ratio";
    /** false: no sparkline. For HubSpot cohorts the last points always dip (those leads are too new), which misleads. */
    trend?: boolean;
    value: (k: TrendFigures) => number;
};

/** Leads from ads: Meta leads + Google Ads leads (GA4) + Microsoft conversions. */
const adLeads = (k: TrendFigures) => k.metaLeads + k.googleAdsLeads + k.microsoftConversions + k.chatgptConversions;;

/** The four numbers that answer "how are we doing?". Change the list here to show other headlines. */
const SUMMARY: SummaryDef[] = [
    { label: "Leads uit advertenties", icon: "conversies", format: "number", higherIsBetter: true, kind: "sum", value: adLeads },
    { label: "Leads met afspraak (HubSpot)", icon: "afspraak", format: "number", higherIsBetter: true, kind: "sum", trend: false, value: (k) => k.hubspotAppointments },
    { label: "Online marketingkosten", icon: "kosten", format: "currency", higherIsBetter: false, kind: "sum", value: (k) => k.onlineSpend },
    {
        label: "Kosten per lead (online)",
        icon: "kostenPerConversie",
        format: "currency",
        higherIsBetter: false,
        kind: "ratio",
        value: (k) => (adLeads(k) ? k.onlineSpend / adLeads(k) : 0),
    },
];

/** The sparkline of one summary card. Fetched after the numbers, so the page does not wait for it. */
async function SummaryTrend({ def, start, end }: { def: SummaryDef; start: Date; end: Date }) {
    const trend = await getTrend(toISO(start), toISO(end));
    if (trend.length < 2) return null;

    const fmt = def.format === "currency" ? formatEuro : formatNumber;
    const perDay = def.kind === "sum" && trend[0].days > 1;
    const points = trend.map((t) => {
        const value = perDay ? def.value(t.figures) / t.days : def.value(t.figures);
        return { start: t.start, end: t.end, value, label: perDay ? `${fmt(value)} per dag` : fmt(value) };
    });

    const caption = trend[0].days === 1 ? "Verloop per dag" : `Verloop in ${trend.length} stappen${perDay ? ", gemiddeld per dag" : ""}`;
    return <Sparkline points={points} caption={caption} />;
}

/** Headline row at the top of the overview: larger cards with a trend line, the details follow below. */
export default function SummaryRow({
    start,
    end,
    current,
    previous,
    comparisons,
}: {
    start: Date;
    end: Date;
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
                >
                    {s.trend !== false && (
                        <Suspense fallback={<SparklineSkeleton />}>
                            <SummaryTrend def={s} start={start} end={end} />
                        </Suspense>
                    )}
                </KpiCard>
            ))}
        </div>
    );
}