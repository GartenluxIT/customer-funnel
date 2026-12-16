import KpiCard from "@/components/KpiCard";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import type { Period } from "@/lib/dates";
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
export default async function KostenKaartjes({ start, end, compare }: Period & { compare: Period | null }) {
    const data = await getKostenData();

    return (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {KAARTEN.map((k) => {
                const nu = beschikbaarheid(data, start, end, { omzetNodig: k.omzetNodig });
                const toen = compare
                    ? vergelijkBeschikbaarheid(data, nu, start, compare.start, { omzetNodig: k.omzetNodig })
                    : null;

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
                        previous={toen?.ok ? k.waarde(data, toen.maanden) : undefined}
                        previousUnavailable={toen && !toen.ok ? toen.reden : undefined}
                    />
                );
            })}
        </div>
    );
}