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
import GoogleIcon from "@/components/GoogleIcon";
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
        <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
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

        getGoogleLeadsPerCountry(start, end),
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
        <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">

            <div className="mb-6 flex flex-col gap-4">
                <SiteSelect options={siteOptions} value={site} />
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>
            <Section title="Verkeersbronnen per site (sessies)" icon={<GoogleIcon />}>
                <SiteComparisonTable columns={siteColumns} data={bronnenPerSite} />
            </Section>
            <p>commentaar claude: Juist in deze tabel zie je of twee properties dezelfde site meten (Gartenluex.de	& Gartenlüx NL). Zodra dat is uitgezocht en opgelost, laat de tabel dat vanzelf zien.</p>
            <br />

            {landen.map((land) => (
                <details key={land.code} open className="group mb-6 rounded-sm bg-surface shadow-sm">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-4 select-none [&::-webkit-details-marker]:hidden">
                        <Flag code={land.code} />
                        <h2 className="text-xl font-semibold text-gray-900">{land.naam}</h2>
                        <svg
                            viewBox="0 0 20 20"
                            className="ml-auto h-5 w-5 text-gray-400 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                        >
                            <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                    </summary>

                    <div className="grid grid-cols-1 gap-4 bg-gray-100 p-4 md:grid-cols-2">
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
                </details>
            ))}
        </main>
    );
}