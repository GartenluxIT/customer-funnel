import KpiCard, { type Comparison } from "@/components/ui/KpiCard";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import type { ComparisonPeriod, Period } from "@/lib/dates";
import {
    beschikbaarheid,
    getKostenData,
    kostenIn,
    offline,
    omzetIn,
    overig,
    som,
    vergelijkBeschikbaarheid,
    type KostenData,
    type Maand,
} from "@/lib/marketingkosten";

// EU-blauw met goud: dezelfde stijl als het euro-icoon in de kopbalk
const KLEUR = "#003399";
const SYMBOOL = "#FFCC00";

type Kaart = {
    label: string;
    icon: MetricSoort;
    format: "currency" | "percent";
    omzetNodig?: boolean;
    waarde: (data: KostenData, maanden: Maand[]) => number;
};

const KAARTEN: Kaart[] = [
    { label: "Offline kosten", icon: "offline", format: "currency", waarde: (d, m) => som(kostenIn(d, m, offline)) },
    { label: "Bureau, tools & overig", icon: "bureau", format: "currency", waarde: (d, m) => som(kostenIn(d, m, overig)) },
    { label: "Alle marketingkosten (incl. Meta & Google, volgens facturen)", icon: "kosten", format: "currency", waarde: (d, m) => som(kostenIn(d, m)) },
    {
        label: "Marketingkosten in % van de omzet",
        icon: "aandeel",
        format: "percent",
        omzetNodig: true,
        waarde: (d, m) => {
            const omzet = som(omzetIn(d, m));
            return omzet ? (som(kostenIn(d, m)) / omzet) * 100 : 0;
        },
    },
];

/** De vier kostenkaartjes. Is er voor een periode geen data, dan staat dat duidelijk op het kaartje. */
export default async function KostenKaartjes({
    start,
    end,
    compare,
    comparisons = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [],
}: Period & {
    /** One comparison period (older pages). Use `comparisons` for several. */
    compare?: Period | null;
    comparisons?: ComparisonPeriod[];
}) {
    const data = await getKostenData();

    return (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {KAARTEN.map((k) => {
                const nu = beschikbaarheid(data, start, end, { omzetNodig: k.omzetNodig });
                const compared: Comparison[] = comparisons.map((c) => {
                    const then = vergelijkBeschikbaarheid(data, nu, start, c.start, { omzetNodig: k.omzetNodig });
                    if (!then) return { label: c.label, unavailable: "niet beschikbaar" };
                    return then.ok
                        ? { label: c.label, value: k.waarde(data, then.maanden) }
                        : { label: c.label, unavailable: then.reden };
                });

                return (
                    <KpiCard
                        key={k.label}
                        label={k.label}
                        format={k.format}
                        higherIsBetter={false}
                        icon={<MetricIcon soort={k.icon} color={KLEUR} symbolColor={SYMBOOL} />}
                        value={nu.ok ? k.waarde(data, nu.maanden) : 0}
                        unavailable={nu.ok ? undefined : nu.reden}
                        note={nu.ok ? nu.onvolledig : undefined}
                        comparisons={compared.length > 0 ? compared : undefined}
                    />
                );
            })}
        </div>
    );
}