import { Suspense } from "react";
import { connection } from "next/server";
import {
    GA_SITES,
    getAnalyticsPerCountry,
    getGoogleLeadsPerCountry,
    getTrafficSources,
    type GaSite,
} from "@/lib/google-analytics";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import SiteSelect from "@/components/navigation/SiteSelect";
import KpiCard from "@/components/ui/KpiCard";
import GoogleIcon from "@/components/icons/GoogleIcon";
import Flag from "@/components/ui/Flag";
import PeriodCard from "@/components/ui/PeriodCard";
import SiteComparisonTable from "@/components/analytics/SiteComparisonTable";
import Section from "@/components/ui/Section";
import MetricIcon, { ANALYTICS_KLEUREN, type MetricSoort } from "@/components/icons/MetricIcon";
import PageLoading from "@/components/ui/PageLoading";

function parseSite(value: string | string[] | undefined): GaSite {
    const raw = Array.isArray(value) ? value[0] : value;
    return raw && Object.hasOwn(GA_SITES, raw) ? (raw as GaSite) : "gartenlux_de";
}

export default function GooglePage({
    searchParams,
}: {
    searchParams: Promise<PeriodParams>;
}) {
    return (
        <Suspense fallback={<PageLoading message="Data en campagnes ophalen uit Google Analytics" />}>
            <GoogleContent searchParams={searchParams} />
        </Suspense>
    );
}

async function GoogleContent({
    searchParams,
}: {
    searchParams: Promise<PeriodParams & { site?: string | string[] }>;
}) {
    await connection();

    const params = await searchParams;
    const { start, end, compare } = resolvePeriods(params);
    const site = parseSite(params.site);

    const siteOptions = Object.entries(GA_SITES)
        .filter(([, s]) => s.propertyId) // sites zonder ID niet tonen
        .map(([key, s]) => ({ key, naam: s.naam }));

    const [nu, vorig, leadsNu, leadsVorig] = await Promise.all([
        getAnalyticsPerCountry(start, end, site),
        compare ? getAnalyticsPerCountry(compare.start, compare.end, site) : null,

        getGoogleLeadsPerCountry(start, end, site),
        compare ? getGoogleLeadsPerCountry(compare.start, compare.end, site) : null,
    ]);

    const vergelijkSites = (Object.keys(GA_SITES) as GaSite[]).filter((s) => GA_SITES[s].propertyId);

    const bronnenPerSite = Object.fromEntries(
        await Promise.all(
            vergelijkSites.map(async (s) => [s, await getTrafficSources(s, start, end)] as const)
        )
    );

    const siteColumns = vergelijkSites.map((s) => ({ key: s, naam: GA_SITES[s].naam }));

    const cards = [
        { label: "Sessies", key: "sessions", format: "number", icon: "sessie" },
        { label: "Gebruikers", key: "users", format: "number", icon: "klant" },
        { label: "Nieuwe gebruikers", key: "newUsers", format: "number", icon: "nieuweGebruiker" },
        { label: "Paginaweergaven", key: "pageViews", format: "number", icon: "impressies" },
        { label: "Conversies (key events)", key: "keyEvents", format: "number", icon: "conversies" },
        { label: "Conversieratio", key: "keyEventRate", format: "percent", icon: "conversieratio" },
        { label: "Engagement rate", key: "engagementRate", format: "percent", icon: "engagement" },
        { label: "Gem. sessieduur", key: "avgSessionDuration", format: "duration", icon: "tijd" },
    ] as const satisfies readonly {
        label: string;
        key: string;
        format: "number" | "percent" | "duration";
        icon: MetricSoort;
    }[];

    // alleen organisch: het Google Ads-verkeer staat op de Google Ads-tab
    const leadCards = [
        { label: "Leads via Google organisch", key: "organischLeads", format: "number", icon: "conversies" },
        { label: "Sessies via Google organisch", key: "organischSessies", format: "number", icon: "sessie" },
        { label: "Afspraakaanvragen via Google organisch", key: "organischAfspraken", format: "number", icon: "afspraak" },
    ] as const satisfies readonly {
        label: string;
        key: string;
        format: "number" | "percent" | "duration";
        icon: MetricSoort;
    }[];

    const landen = [
        { code: "DE", naam: "Duitsland" },
        { code: "NL", naam: "Nederland" },
        { code: "BE", naam: "België" },
        { code: "onbekend", naam: "Onbekend" },
    ] as const;



    return (
        <main className="mx-auto w-full max-w-5xl px-6 py-8">

            <div className="mb-6 flex flex-col gap-4">
                <SiteSelect options={siteOptions} value={site} />
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>
            <Section title="Verkeersbronnen per site (sessies)" icon={<MetricIcon soort="sessie" colors={ANALYTICS_KLEUREN} />}>
                <SiteComparisonTable columns={siteColumns} data={bronnenPerSite} />
                <p className="mt-3 text-xs text-gray-500">
                    Lijken twee kolommen bijna gelijk, dan meten die properties waarschijnlijk dezelfde website.
                </p>
            </Section>

            {landen.map((land) => (
                <Section
                    key={land.code}
                    title={land.naam}
                    icon={<Flag code={land.code} />}
                    iconClassName="flex h-6 w-7 items-center"
                >
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {cards.map((c) => (
                            <KpiCard
                                key={c.key}
                                label={c.label}
                                value={nu[land.code][c.key]}
                                previous={vorig?.[land.code][c.key]}
                                format={c.format}
                                icon={<MetricIcon soort={c.icon} colors={ANALYTICS_KLEUREN} />}
                            />
                        ))}

                        {leadCards.map((c) => (
                            <KpiCard
                                key={c.key}
                                label={c.label}
                                value={leadsNu[land.code][c.key]}
                                previous={leadsVorig?.[land.code][c.key]}
                                format={c.format}
                                icon={<MetricIcon soort={c.icon} colors={ANALYTICS_KLEUREN} />}
                            />
                        ))}
                    </div>
                </Section>
            ))}
        </main>
    );
}