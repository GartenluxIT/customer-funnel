import { connection } from "next/server";
import { getKerncijfers, type Kerncijfers } from "@/lib/kerncijfers";
import type { ComparisonPeriod } from "@/lib/dates";
import SectionHeading from "@/components/ui/SectionHeading";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard, { type Comparison } from "@/components/ui/KpiCard";
import EuroIcon from "@/components/icons/EuroIcon";
import LeadsIcon from "@/components/icons/LeadsIcon";
import MetricIcon, { GOOGLE_KLEUREN, type MetricSoort } from "@/components/icons/MetricIcon";
import KostenKaartjes from "@/components/costs/KostenKaartjes";
import TotaalKosten from "@/components/costs/TotaalKosten";
import OfflineHeading from "@/components/costs/OfflineHeading";
import Notice from "@/components/ui/Notice";

// colour per channel; the symbol says what the card measures
const HUBSPOT = "#FF7A59";
const META = "#1877F2";
const EU_BLUE = "#003399";
const GOLD = "#FFCC00";

const icon = (kind: MetricSoort, colour: string | typeof GOOGLE_KLEUREN, symbolColour?: string) =>
    typeof colour === "string" ? (
        <MetricIcon soort={kind} color={colour} symbolColor={symbolColour} />
    ) : (
        <MetricIcon soort={kind} colors={colour} />
    );

type CardDef = {
    label: string;
    key: keyof Kerncijfers;
    format: "number" | "currency";
    higherIsBetter?: boolean;
    icon: React.ReactNode;
};

const LEAD_CARDS: CardDef[] = [
    { label: "Lifecyclestage leads HubSpot", key: "hubspotLeads", format: "number", icon: icon("klant", HUBSPOT) },
    { label: "Showroombezoekers", key: "showroombezoekers", format: "number", icon: icon("winkel", HUBSPOT) },
    { label: "Meta leads", key: "metaLeads", format: "number", icon: icon("conversies", META) },
    { label: "Google Ads leads", key: "googleAdsLeads", format: "number", icon: icon("conversies", GOOGLE_KLEUREN) },
    { label: "Google organisch leads", key: "googleOrganischLeads", format: "number", icon: icon("route", GOOGLE_KLEUREN) },
    { label: "Afspraakaanvragen via Google Ads", key: "googleAdsAfspraken", format: "number", icon: icon("afspraak", GOOGLE_KLEUREN) },
];

const ONLINE_COST_CARDS: CardDef[] = [
    { label: "Totale online marketing uitgaven", key: "onlineSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", EU_BLUE, GOLD) },
    { label: "Meta spend", key: "metaSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", META) },
    { label: "Google Ads spend", key: "googleAdsSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", GOOGLE_KLEUREN) },
    { label: "Kosten per lead Meta", key: "metaCpl", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", META) },
    { label: "Kosten per lead Google Ads (GA4)", key: "googleAdsCpl", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", GOOGLE_KLEUREN) },
];

function isWholeMonths(start: Date, end: Date) {
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    return start.getUTCDate() === 1 && end.getUTCDate() === lastDay;
}

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

/**
 * The overview used by the Dag, Maand and Flex pages. Only the periods differ:
 * `comparisons` may hold none, one or several periods to compare against.
 */
export default async function Overzicht({
    start,
    end,
    comparisons = [],
    showCostExplanation = false,
}: {
    start: Date;
    end: Date;
    comparisons?: ComparisonPeriod[];
    showCostExplanation?: boolean;
}) {
    await connection();

    const [current, ...previous] = await Promise.all([
        getKerncijfers(start, end),
        ...comparisons.map((c) => getKerncijfers(c.start, c.end)),
    ]);

    const comparisonsFor = (key: keyof Kerncijfers): Comparison[] | undefined =>
        comparisons.length > 0 ? comparisons.map((c, i) => ({ label: c.label, value: previous[i][key] })) : undefined;

    const renderCards = (cards: CardDef[]) =>
        cards.map((c) => (
            <KpiCard
                key={c.key}
                label={c.label}
                value={current[c.key]}
                format={c.format}
                higherIsBetter={c.higherIsBetter ?? true}
                icon={c.icon}
                comparisons={comparisonsFor(c.key)}
            />
        ));

    return (
        <main className="dashboard-page">
            <div className="mb-6">
                <PeriodCard period={{ start, end }} comparisons={comparisons} />
            </div>

            <SectionHeading title="Leads & afspraken" subtitle="HubSpot, Meta en Google" icon={<LeadsIcon />} accent="#E8B84A" />
            <div className="card-grid">{renderCards(LEAD_CARDS)}</div>

            <SectionHeading
                title="Online marketingkosten"
                subtitle="Rechtstreeks uit Meta en Google Ads, alle landen"
                icon={<EuroIcon />}
                accent="#E8B84A"
                aside={
                    <>
                        <p className="text-xs text-gray-500">Totaal</p>
                        <p className="text-xl font-semibold text-gray-900">{euro.format(current.onlineSpend)}</p>
                    </>
                }
            />
            <div className="card-grid">{renderCards(ONLINE_COST_CARDS)}</div>
            <Notice className="mb-6 mt-3">Microsoft Advertising en ChatGPT Ads komen hier zodra de koppelingen klaar zijn.</Notice>

            <OfflineHeading start={start} end={end} />
            <KostenKaartjes start={start} end={end} comparisons={comparisons} />

            {showCostExplanation && !isWholeMonths(start, end) && (
                <Notice className="-mt-3 mb-6">
                    Online kosten tellen elke dag van je periode mee, offline kosten alleen hele maanden. Kies hele
                    maanden (bijvoorbeeld 1 mei t/m 30 juni) om beide één op één te vergelijken.
                </Notice>
            )}

            <SectionHeading
                title="Totale marketingkosten"
                subtitle="Online per dag (API's) + offline & overig per volledige maand (kostenoverzicht)"
                icon={<EuroIcon />}
                accent="#E8B84A"
                aside={<TotaalKosten start={start} end={end} online={current.onlineSpend} />}
            />
        </main>
    );
}