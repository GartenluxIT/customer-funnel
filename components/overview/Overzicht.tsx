import { connection } from "next/server";
import { getKerncijfers, type CountryFigures, type Kerncijfers } from "@/lib/metrics/kerncijfers";
import { beschikbaarheid, getKostenData } from "@/lib/sheet/marketingkosten";
import type { ComparisonPeriod } from "@/lib/dates";
import SectionHeading from "@/components/ui/SectionHeading";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard from "@/components/ui/KpiCard";
import EuroIcon from "@/components/icons/EuroIcon";
import MetricIcon, { GOOGLE_KLEUREN, type MetricSoort } from "@/components/icons/MetricIcon";
import KostenKaartjes from "@/components/costs/KostenKaartjes";
import TotaalKosten from "@/components/costs/TotaalKosten";
import OfflineTotaal from "@/components/costs/OfflineTotaal";
import Notice from "@/components/ui/Notice";
import SummaryRow from "@/components/overview/SummaryRow";
import ChannelColumn from "@/components/overview/ChannelColumn";
import TargetsSection from "@/components/targets/TargetsSection";
import CountrySwitch from "@/components/overview/CountrySwitch";
import CountrySplit from "@/components/overview/CountrySplit";
import AppointmentSection from "@/components/overview/AppointmentSection";
import JourneyFunnel from "@/components/overview/JourneyFunnel";
import Flag from "@/components/ui/Flag";

// colour per channel; the symbol says what the card measures
const HUBSPOT = "#FF7A59";
const META = "#1877F2";
const MICROSOFT = "#0078D4";
const CHATGPT = "#10A37F";

const icon = (kind: MetricSoort, colour: string | typeof GOOGLE_KLEUREN, symbolColour?: string) =>
    typeof colour === "string" ? (
        <MetricIcon soort={kind} color={colour} symbolColor={symbolColour} />
    ) : (
        <MetricIcon soort={kind} colors={colour} />
    );

/** Countries with a button above the channel columns. */
const COUNTRIES = [
    { code: "DE", naam: "Duitsland" },
    { code: "NL", naam: "Nederland" },
    { code: "BE", naam: "België" },
];

/** Only the key figures that are a single number (not the per-country split). */
type NumberKey = { [K in keyof Kerncijfers]-?: Kerncijfers[K] extends number ? K : never }[keyof Kerncijfers];

/** "share": a count or amount split over the countries. "value": a rate worked out per country. */
type Split = { mode: "share" | "value"; value: (c: CountryFigures) => number | undefined };
const share = (pick: (c: CountryFigures) => number): Split => ({ mode: "share", value: pick });
const rate = (a: (c: CountryFigures) => number, b: (c: CountryFigures) => number): Split => ({
    mode: "value",
    value: (c) => (b(c) ? a(c) / b(c) : undefined),
});

type CardDef = {
    label: string;
    key: NumberKey;
    /** Where this number comes from, per country, at the bottom of the card. */
    split?: Split;
    format: "number" | "currency";
    higherIsBetter?: boolean;
    icon: React.ReactNode;
};

type Channel = { name: string; description?: string; colour: string | readonly string[]; cards: CardDef[] };

/**
 * The overview answers one question per column: how is this channel doing?
 * Leads, spend and cost per lead of a channel sit together, so you compare down, not across the page.
 * The totals are in the summary row at the top, so they are not repeated here.
 */
const CHANNELS: Channel[] = [
    {
        name: "Meta",
        description: "Facebook & Instagram",
        colour: META,
        cards: [
            { label: "Leads", key: "metaLeads", format: "number", icon: icon("conversies", META), split: share((c) => c.metaLeads) },
            { label: "Uitgaven", key: "metaSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", META), split: share((c) => c.metaSpend) },
            { label: "Kosten per lead", key: "metaCpl", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", META), split: rate((c) => c.metaSpend, (c) => c.metaLeads) },
            { label: "Kosten per afspraak (HubSpot)", key: "metaCostPerAppointment", format: "currency", higherIsBetter: false, icon: icon("afspraak", META), split: rate((c) => c.metaSpend, (c) => c.metaAppointments) },
        ],
    },
    {
        name: "Google Ads",
        description: "leads volgens GA4",
        colour: GOOGLE_KLEUREN,
        cards: [
            { label: "Leads", key: "googleAdsLeads", format: "number", icon: icon("conversies", GOOGLE_KLEUREN), split: share((c) => c.googleAdsLeads) },
            { label: "Uitgaven", key: "googleAdsSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", GOOGLE_KLEUREN), split: share((c) => c.googleAdsSpend) },
            { label: "Kosten per lead", key: "googleAdsCpl", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", GOOGLE_KLEUREN), split: rate((c) => c.googleAdsSpend, (c) => c.googleAdsLeads) },
            { label: "Kosten per afspraak (HubSpot)", key: "googleAdsCostPerAppointment", format: "currency", higherIsBetter: false, icon: icon("afspraak", GOOGLE_KLEUREN), split: rate((c) => c.googleAdsSpend, (c) => c.googleAdsAppointments) },
            { label: "Afspraakaanvragen (GA4)", key: "googleAdsAfspraken", format: "number", icon: icon("afspraak", GOOGLE_KLEUREN), split: share((c) => c.googleAdsAfspraken) },
        ],
    },
    {
        name: "Microsoft",
        description: "Bing, conversies volgens Microsoft",
        colour: MICROSOFT,
        cards: [
            { label: "Conversies", key: "microsoftConversions", format: "number", icon: icon("conversies", MICROSOFT), split: share((c) => c.microsoftConversions) },
            { label: "Leads (GA4)", key: "microsoftLeads", format: "number", icon: icon("formulier", MICROSOFT), split: share((c) => c.microsoftLeads) },
            { label: "Uitgaven", key: "microsoftSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", MICROSOFT), split: share((c) => c.microsoftSpend) },
            { label: "Kosten per conversie", key: "microsoftCpa", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", MICROSOFT), split: rate((c) => c.microsoftSpend, (c) => c.microsoftConversions) },
        ],
    },
    {
        name: "ChatGPT Ads",
        description: "conversies volgens ChatGPT Ads",
        colour: CHATGPT,
        cards: [
            { label: "Conversies", key: "chatgptConversions", format: "number", icon: icon("conversies", CHATGPT), split: share((c) => c.chatgptConversions) },
            { label: "Uitgaven", key: "chatgptSpend", format: "currency", higherIsBetter: false, icon: icon("kosten", CHATGPT), split: share((c) => c.chatgptSpend) },
            { label: "Kosten per conversie", key: "chatgptCpa", format: "currency", higherIsBetter: false, icon: icon("kostenPerConversie", CHATGPT), split: rate((c) => c.chatgptSpend, (c) => c.chatgptConversions) },
        ],
    },
    {
        name: "Google organisch",
        description: "zonder advertentiekosten",
        colour: [GOOGLE_KLEUREN[2]],
        cards: [{ label: "Leads", key: "googleOrganischLeads", format: "number", icon: icon("route", GOOGLE_KLEUREN), split: share((c) => c.googleOrganischLeads) }],
    },
    {
        name: "HubSpot",
        description: "wat er met de leads gebeurt",
        colour: HUBSPOT,
        cards: [
            { label: "Nieuwe leads", key: "hubspotLeads", format: "number", icon: icon("klant", HUBSPOT), split: share((c) => c.hubspotLeads) },
            { label: "Leads met afspraak", key: "hubspotAppointments", format: "number", icon: icon("afspraak", HUBSPOT), split: share((c) => c.hubspotAppointments) },
            { label: "Offerte verstuurd", key: "hubspotQuotes", format: "number", icon: icon("formulier", HUBSPOT), split: share((c) => c.hubspotQuotes) },
            { label: "Offerte geaccepteerd", key: "hubspotWon", format: "number", icon: icon("klant", HUBSPOT), split: share((c) => c.hubspotWon) },
        ],
    },
];

function isWholeMonths(start: Date, end: Date) {
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    return start.getUTCDate() === 1 && end.getUTCDate() === lastDay;
}

/**
 * The Overzicht page (app/page.tsx) for any period.
 * `comparisons` may hold none, one or several periods to compare against.
 */
export default async function Overzicht({
    start,
    end,
    comparisons = [],
    showCostExplanation = false,
    targets = "period",
}: {
    start: Date;
    end: Date;
    comparisons?: ComparisonPeriod[];
    showCostExplanation?: boolean;
    /** "monthToDate" for a single day: judge this month so far instead of that one day. */
    targets?: "period" | "monthToDate";
}) {
    await connection();

    const [costData, current, ...previous] = await Promise.all([
        getKostenData(),
        getKerncijfers(start, end),
        ...comparisons.map((c) => getKerncijfers(c.start, c.end)),
    ]);
    // are there offline costs for this period (whole months in the Sheet)? If not: grey title with the reason
    const offline = beschikbaarheid(costData, start, end);

    /**
     * The channel cards for all countries together (country undefined) or for one country.
     * All countries: the total, with the split per country at the bottom of the card.
     * One country: every card takes its value from that country's figures, comparisons too, without the split.
     */
    const renderCards = (cards: CardDef[], country?: string) =>
        cards.map((c) => {
            const valueOf = (k: Kerncijfers) =>
                country ? (c.split?.value(k.countries[country] ?? ({} as CountryFigures)) ?? 0) : k[c.key];
            return (
                <KpiCard
                    key={c.key}
                    label={c.label}
                    value={valueOf(current)}
                    format={c.format}
                    higherIsBetter={c.higherIsBetter ?? true}
                    icon={c.icon}
                    comparisons={
                        comparisons.length > 0 ? comparisons.map((cmp, i) => ({ label: cmp.label, value: valueOf(previous[i]) })) : undefined
                    }
                >
                    {/* all countries: show where the number comes from; one country: the card is that country already */}
                    {!country && c.split && (
                        <CountrySplit
                            mode={c.split.mode}
                            format={c.format === "currency" ? "currency" : "number"}
                            values={Object.fromEntries(Object.entries(current.countries).map(([code, f]) => [code, c.split!.value(f)]))}
                        />
                    )}
                </KpiCard>
            );
        });

    const channelGrid = (country?: string) => (
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {CHANNELS.map((ch) => (
                <ChannelColumn key={ch.name} name={ch.name} description={ch.description} colour={ch.colour}>
                    {renderCards(ch.cards, country)}
                </ChannelColumn>
            ))}
        </div>
    );

    // only countries that have any figures in this period get a button
    const countries = COUNTRIES.filter((c) => {
        const f = current.countries[c.code];
        return f && Object.values(f).some((v) => v > 0);
    });

    return (
        <main className="dashboard-page">
            <PeriodCard period={{ start, end }} comparisons={comparisons} />
            <SummaryRow start={start} end={end} current={current} previous={previous} comparisons={comparisons} />
            <JourneyFunnel start={start} end={end} comparisons={comparisons} />
            <AppointmentSection start={start} end={end} comparisons={comparisons} />
            <TargetsSection start={start} end={end} mode={targets} figures={current} />

            <CountrySwitch
                title="Per kanaal"
                subtitle="Leads en online kosten van elk kanaal, en wat HubSpot er daarna van ziet"
                options={[
                    { key: "all", label: "Alle landen" },
                    ...countries.map((c) => ({ key: c.code, label: c.naam, icon: <Flag code={c.code} /> })),
                ]}
                panels={Object.fromEntries([["all", channelGrid()], ...countries.map((c) => [c.code, channelGrid(c.code)])])}
            />
            <div className="mb-6 mt-4 flex flex-col gap-1">
                <Notice>
                    HubSpot-cijfers gaan over de leads die in deze periode binnenkwamen, met hun lead status van nu. Recente leads
                    hebben nog weinig tijd gehad om een afspraak of offerte te krijgen.
                </Notice>
                {current.microsoftError && (
                    <Notice tone="warning">
                        Microsoft niet (volledig) opgehaald; de online kosten missen dat deel. {current.microsoftError}
                    </Notice>
                )}
                {current.chatgptError && (
                    <Notice tone="warning">
                        ChatGPT Ads niet (volledig) opgehaald; de online kosten missen dat deel. {current.chatgptError}
                    </Notice>
                )}
            </div>

            <SectionHeading
                title="Offline & overige kosten"
                subtitle="Uit het kostenoverzicht · alleen per volledige maand"
                icon={<EuroIcon />}
                accent="#E8B84A"
                unavailable={offline.ok ? undefined : offline.reden}
                aside={offline.ok ? <OfflineTotaal start={start} end={end} /> : undefined}
            >
                <KostenKaartjes start={start} end={end} comparisons={comparisons} />

                {showCostExplanation && !isWholeMonths(start, end) && (
                    <Notice className="-mt-3 mb-6">
                        Online kosten tellen elke dag van je periode mee, offline kosten alleen hele maanden. Kies hele
                        maanden (bijvoorbeeld 1 mei t/m 30 juni) om beide één op één te vergelijken.
                    </Notice>
                )}
            </SectionHeading>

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