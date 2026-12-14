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
import SiteSelect from "@/components/SiteSelect";
import KpiCard from "@/components/KpiCard";
import GoogleIcon from "@/components/icons/GoogleIcon";
import Flag from "@/components/Flag";
import PeriodCard from "@/components/PeriodCard";
import SiteComparisonTable from "@/components/SiteComparisonTable";
import Section from "@/components/Section";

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
        <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Google Analytics laden...</main>}>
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
        { label: "Sessies", key: "sessions", format: "number" },
        { label: "Gebruikers", key: "users", format: "number" },
        { label: "Nieuwe gebruikers", key: "newUsers", format: "number" },
        { label: "Paginaweergaven", key: "pageViews", format: "number" },
        { label: "Conversies (key events)", key: "keyEvents", format: "number" },
        { label: "Conversieratio", key: "keyEventRate", format: "percent" },
        { label: "Engagement rate", key: "engagementRate", format: "percent" },
        { label: "Gem. sessieduur", key: "avgSessionDuration", format: "duration" },
    ] as const;

    const landen = [
        { code: "DE", naam: "Duitsland" },
        { code: "NL", naam: "Nederland" },
        { code: "BE", naam: "België" },
        { code: "onbekend", naam: "Onbekend" },
    ] as const;

    const leadCards = [
        { label: "Leads via Google Ads", key: "adsLeads", format: "number" },
        { label: "Sessies via Google Ads", key: "adsSessies", format: "number" },
        { label: "Leads via Google organisch", key: "organischLeads", format: "number" },
        { label: "Sessies via Google organisch", key: "organischSessies", format: "number" },
        { label: "Afspraakaanvragen via Google Ads", key: "adsAfspraken", format: "number" },
        { label: "Afspraakaanvragen via Google organisch", key: "organischAfspraken", format: "number" },
    ] as const;

    return (
        <main className="mx-auto w-full max-w-5xl px-6 py-8">

            <div className="mb-6 flex flex-col gap-4">
                <SiteSelect options={siteOptions} value={site} />
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>
            <Section title="Verkeersbronnen per site (sessies)" icon={<GoogleIcon />}>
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
                                icon={<GoogleIcon />}
                            />
                        ))}

                        {leadCards.map((c) => (
                            <KpiCard
                                key={c.key}
                                label={c.label}
                                value={leadsNu[land.code][c.key]}
                                previous={leadsVorig?.[land.code][c.key]}
                                format={c.format}
                                icon={<GoogleIcon />}
                            />
                        ))}
                    </div>
                </Section>
            ))}
        </main>
    );
}