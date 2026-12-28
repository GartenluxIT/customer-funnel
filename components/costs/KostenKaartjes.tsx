import KpiCard, { type Comparison } from "@/components/ui/KpiCard";
import Notice from "@/components/ui/Notice";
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
} from "@/lib/sheet/marketingkosten";

// EU-blauw met goud: dezelfde stijl als het euro-icoon in de kopbalk
const KLEUR = "#003399";
const SYMBOOL = "#FFCC00";

type Kaart = {
    label: string;
    icon: MetricSoort;
    format: "currencyExact" | "percent";
    omzetNodig?: boolean;
    waarde: (data: KostenData, maanden: Maand[]) => number;
};

/** Reasons are full sentences; inside a sentence they start lower-case. */
const inline = (text: string) => text.charAt(0).toLowerCase() + text.slice(1).replace(/\.$/, "");

const KAARTEN: Kaart[] = [
    { label: "Offline kosten", icon: "offline", format: "currencyExact", waarde: (d, m) => som(kostenIn(d, m, offline)) },
    { label: "Bureau, tools & overig", icon: "bureau", format: "currencyExact", waarde: (d, m) => som(kostenIn(d, m, overig)) },
    { label: "Alle marketingkosten (facturen)", icon: "kosten", format: "currencyExact", waarde: (d, m) => som(kostenIn(d, m)) },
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

/**
 * The cost cards from the Sheet. Only cards with data are shown; whatever is missing
 * is explained in one quiet line underneath instead of an empty card per metric.
 */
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

    const cards = KAARTEN.map((k) => ({ k, now: beschikbaarheid(data, start, end, { omzetNodig: k.omzetNodig }) }));
    const shown = cards.filter((c) => c.now.ok);
    const missing = cards.filter((c) => !c.now.ok);
    const notes = [...new Set(shown.map((c) => (c.now.ok ? c.now.onvolledig : undefined)).filter((n): n is string => !!n))];

    // Nothing at all for this period: one line, no cards.
    if (shown.length === 0) {
        return (
            <Notice className="mb-6">
                Geen offline en overige kosten voor deze periode: {missing[0].now.ok ? "" : inline(missing[0].now.reden)}.
                Deze kosten staan per hele maand in het kostenoverzicht.
            </Notice>
        );
    }

    return (
        <div className="mb-6">
            <div className="card-grid">
                {shown.map(({ k, now }) => {
                    if (!now.ok) return null;
                    const compared: Comparison[] = comparisons.map((c) => {
                        const then = vergelijkBeschikbaarheid(data, now, start, c.start, { omzetNodig: k.omzetNodig });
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
                            value={k.waarde(data, now.maanden)}
                            comparisons={compared.length > 0 ? compared : undefined}
                        />
                    );
                })}
            </div>

            {/* the same remark used to sit on every card; now once, under the cards */}
            {notes.length > 0 && (
                <Notice tone="warning" className="mt-3">
                    {notes.join(" · ")}
                </Notice>
            )}

            {missing.length > 0 && (
                <Notice className="mt-3">
                    Nog niet beschikbaar:{" "}
                    {missing.map(({ k, now }, i) => (
                        <span key={k.label}>
                            {i > 0 && "; "}
                            {k.label.toLowerCase()} ({now.ok ? "" : inline(now.reden)})
                        </span>
                    ))}
                </Notice>
            )}
        </div>
    );
}