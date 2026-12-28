import { Suspense } from "react";
import { connection } from "next/server";
import {
    GA_SITES,
    getAnalyticsPerCountry,
    getGoogleLeadsPerCountry,
    getTrafficSources,
    type GaSite,
} from "@/lib/google/google-analytics";
import { resolvePeriods, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
import { combine, siteTotal, type SiteMetrics } from "@/lib/metrics/analytics-totals";
import SiteTabs from "@/components/navigation/SiteTabs";
import KpiCard from "@/components/ui/KpiCard";
import Flag from "@/components/ui/Flag";
import PeriodCard from "@/components/ui/PeriodCard";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import PageLoading from "@/components/ui/PageLoading";
import ChannelColumn from "@/components/overview/ChannelColumn";
import SiteComparisonTable from "@/components/analytics/SiteComparisonTable";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import { LOADING } from "@/components/ui/loadingLayouts";

type CardDef = {
    label: string;
    key: keyof SiteMetrics;
    format: "number" | "percent" | "duration";
    icon: MetricSoort;
};

/** Top row: the four numbers that say how the site is doing, all countries together. */
const SUMMARY: CardDef[] = [
    { label: "Sessies", key: "sessions", format: "number", icon: "sessie" },
    { label: "Gebruikers", key: "users", format: "number", icon: "klant" },
    { label: "Leads via Google organisch", key: "organischLeads", format: "number", icon: "conversies" },
    { label: "Conversieratio", key: "keyEventRate", format: "percent", icon: "conversieratio" },
];

/** The rest of the site figures, grouped by question. Nothing here repeats the summary. */
const GROUPS: { name: string; description: string; cards: CardDef[] }[] = [
    {
        name: "Bereik",
        description: "hoeveel mensen komen er",
        cards: [
            { label: "Nieuwe gebruikers", key: "newUsers", format: "number", icon: "nieuweGebruiker" },
            { label: "Paginaweergaven", key: "pageViews", format: "number", icon: "impressies" },
            { label: "Sessies via Google organisch", key: "organischSessies", format: "number", icon: "sessie" },
        ],
    },
    {
        name: "Betrokkenheid",
        description: "blijven ze hangen",
        cards: [
            { label: "Engagement rate", key: "engagementRate", format: "percent", icon: "engagement" },
            { label: "Gem. sessieduur", key: "avgSessionDuration", format: "duration", icon: "tijd" },
        ],
    },
    {
        name: "Resultaat",
        description: "levert het iets op",
        cards: [
            { label: "Conversies (key events)", key: "keyEvents", format: "number", icon: "conversies" },
            { label: "Afspraakaanvragen via Google organisch", key: "organischAfspraken", format: "number", icon: "afspraak" },
        ],
    },
];

/** Per country: a short set, so four columns stay easy to compare side by side. */
const COUNTRY_CARDS: CardDef[] = [
    { label: "Sessies", key: "sessions", format: "number", icon: "sessie" },
    { label: "Nieuwe gebruikers", key: "newUsers", format: "number", icon: "nieuweGebruiker" },
    { label: "Engagement rate", key: "engagementRate", format: "percent", icon: "engagement" },
    { label: "Conversieratio", key: "keyEventRate", format: "percent", icon: "conversieratio" },
    { label: "Leads via Google organisch", key: "organischLeads", format: "number", icon: "conversies" },
    { label: "Afspraakaanvragen organisch", key: "organischAfspraken", format: "number", icon: "afspraak" },
];

const COUNTRIES = [
    { code: "DE", naam: "Duitsland" },
    { code: "NL", naam: "Nederland" },
    { code: "BE", naam: "België" },
    { code: "onbekend", naam: "Onbekend" },
] as const;

function parseSite(value: string | string[] | undefined): GaSite {
    const raw = Array.isArray(value) ? value[0] : value;
    return raw && Object.hasOwn(GA_SITES, raw) ? (raw as GaSite) : "gartenlux_de";
}

export default function AnalyticsPage({
    searchParams,
}: {
    searchParams: Promise<PeriodParams & { site?: string | string[] }>;
}) {
    return (
        <Suspense fallback={<PageLoading {...LOADING.analytics} message="Gegevens ophalen uit Google Analytics…" />}>
            <AnalyticsContent searchParams={searchParams} />
        </Suspense>
    );
}

async function AnalyticsContent({
    searchParams,
}: {
    searchParams: Promise<PeriodParams & { site?: string | string[] }>;
}) {
    await connection();

    const params = await searchParams;
    const { start, end, compare } = resolvePeriods(params);
    const site = parseSite(params.site);
    const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

    const sites = (Object.keys(GA_SITES) as GaSite[]).filter((s) => GA_SITES[s].propertyId);

    const [analytics, leads, previousAnalytics, previousLeads, sourcesPerSite] = await Promise.all([
        getAnalyticsPerCountry(start, end, site),
        getGoogleLeadsPerCountry(start, end, site),
        compare ? getAnalyticsPerCountry(compare.start, compare.end, site) : null,
        compare ? getGoogleLeadsPerCountry(compare.start, compare.end, site) : null,
        Promise.all(sites.map(async (s) => [s, await getTrafficSources(s, start, end)] as const)).then(Object.fromEntries),
    ]);

    // analytics and organic leads together, per country and for the whole site
    const perCountry = Object.fromEntries(
        COUNTRIES.map((c) => [c.code, combine(analytics[c.code], leads[c.code])])
    ) as Record<(typeof COUNTRIES)[number]["code"], SiteMetrics>;
    const previousPerCountry =
        previousAnalytics && previousLeads
            ? (Object.fromEntries(
                COUNTRIES.map((c) => [c.code, combine(previousAnalytics[c.code], previousLeads[c.code])])
            ) as typeof perCountry)
            : null;

    const total = siteTotal(Object.values(perCountry));
    const previousTotal = previousPerCountry ? siteTotal(Object.values(previousPerCountry)) : null;

    const card = (def: CardDef, now: SiteMetrics, before: SiteMetrics | null, large = false) => (
        <KpiCard
            key={def.key}
            size={large ? "large" : "default"}
            label={def.label}
            value={now[def.key]}
            format={def.format}
            icon={<MetricIcon soort={def.icon} />}
            comparisons={before ? comparisons.map((c) => ({ label: c.label, value: before[def.key] })) : undefined}
        />
    );

    const siteName = GA_SITES[site].naam;

    return (
        <main className="dashboard-page">
            <SiteTabs options={sites.map((s) => ({ key: s, naam: GA_SITES[s].naam }))} value={site} params={params} />

            <div className="mt-4">
                <PeriodCard period={{ start, end }} comparisons={comparisons} />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {SUMMARY.map((def) => card(def, total, previousTotal, true))}
            </div>

            <SectionHeading title={`${siteName} in cijfers`} subtitle="Alle landen samen" />
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
                {GROUPS.map((g) => (
                    <ChannelColumn key={g.name} name={g.name} description={g.description}>
                        {g.cards.map((def) => card(def, total, previousTotal))}
                    </ChannelColumn>
                ))}
            </div>

            <SectionHeading title="Per land" subtitle={`${siteName}, de belangrijkste cijfers per land naast elkaar`} />
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
                {COUNTRIES.map((c) => (
                    <ChannelColumn
                        key={c.code}
                        name={c.naam}
                        icon={c.code === "onbekend" ? undefined : <Flag code={c.code} />}
                        colour={c.code === "onbekend" ? "#6B7280" : undefined}
                    >
                        {COUNTRY_CARDS.map((def) => card(def, perCountry[c.code], previousPerCountry?.[c.code] ?? null))}
                    </ChannelColumn>
                ))}
            </div>

            <div className="mt-12">
                <Section title="Websites vergelijken (verkeersbronnen, sessies)" defaultOpen={false}>
                    <SiteComparisonTable columns={sites.map((s) => ({ key: s, naam: GA_SITES[s].naam }))} data={sourcesPerSite} />
                    <p className="mt-3 text-xs text-gray-500">
                        Alle websites naast elkaar, los van de keuze bovenaan. Lijken twee kolommen bijna gelijk, dan meten die
                        properties waarschijnlijk dezelfde website.
                    </p>
                </Section>
            </div>
        </main>
    );
}