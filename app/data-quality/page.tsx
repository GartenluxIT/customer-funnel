import { connection } from "next/server";
import { getKerncijfers } from "@/lib/metrics/kerncijfers";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import SectionHeading from "@/components/ui/SectionHeading";
import PageLoading from "@/components/ui/PageLoading";
import PageSuspense from "@/components/loading/PageSuspense";
import SourceProgress from "@/components/loading/SourceProgress";
import Flag from "@/components/ui/Flag";
import ChannelColumn from "@/components/overview/ChannelColumn";
import DataQualitySection, { Gap } from "@/components/quality/DataQualitySection";
import LeadSourcesSection from "@/components/quality/LeadSourcesSection";
import AppointmentSourcesSection from "@/components/quality/AppointmentSourcesSection";
import { CARD, TEXT_META } from "@/lib/styles";
import { LOADING } from "@/components/ui/loadingLayouts";

const COUNTRIES = [
    { code: "DE", naam: "Duitsland" },
    { code: "NL", naam: "Nederland" },
    { code: "BE", naam: "België" },
];

/** How each source counts a lead. Shown on the page, so nobody has to guess why the numbers differ. */
const DEFINITIONS: { source: string; counts: string; country: string; differs: string }[] = [
    {
        source: "Meta",
        counts: "Alle leads die Meta aan een advertentie toekent: Meta-formulieren én website-aanmeldingen via de pixel. Vacaturecampagnes tellen niet mee.",
        country: "Waar de advertentie werd getoond",
        differs: "Rekent een lead toe aan de dag van de advertentie, niet altijd de dag van aanmelding, en telt ook leads die nooit in HubSpot aankomen.",
    },
    {
        source: "Google Ads",
        counts: "Conversies die in het account als doel zijn ingesteld, ook afspraakaanvragen en klikken.",
        country: "Het land van het account",
        differs: "Een conversie is niet altijd een lead; telt soms fracties (data-driven attributie).",
    },
    {
        source: "Microsoft Advertising",
        counts: "Conversies volgens de UET-tag van Microsoft, zoals ingesteld in het account.",
        country: "Het land van het account",
        differs: "Een conversie is niet altijd een lead. Daarom telt het dashboard Microsoft-leads ook via GA4 (bing / cpc), net als bij Google Ads.",
    },
    {
        source: "Google Analytics (GA4)",
        counts: "Formulierverzendingen op de website (key events), uitgesplitst naar het kanaal van het bezoek: google / cpc is Google Ads, bing / cpc is Microsoft.",
        country: "Het land van de bezoeker",
        differs: "Mist bezoekers die cookies weigeren; verwerkt tot 48 uur na.",
    },
    {
        source: "HubSpot",
        counts: "Contacten die in de periode zijn aangemaakt en lead zijn (of verder), met de oorspronkelijke bron.",
        country: "Het land dat de lead invulde",
        differs: "Voegt dubbele aanmeldingen samen tot één contact; bron is de eerste bron van het contact. Google Ads en Microsoft vallen allebei onder \"betaald zoeken\".",
    },
];

export default function DataQualityPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
    return (
        <PageSuspense fallback={<PageLoading {...LOADING.dataQuality} progress={<SourceProgress sources={["hubspot", "meta", "googleAds", "ga4", "microsoft", "chatgpt"]} message="Bronnen naast elkaar leggen…" />} />}>
            <DataQualityContent searchParams={searchParams} />
        </PageSuspense>
    );
}

async function DataQualityContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
    await connection();
    const { start, end } = resolvePeriods(await searchParams);
    const current = await getKerncijfers(start, end);

    return (
        <main className="dashboard-page">
            <PeriodCard period={{ start, end }} />

            {/* 1. the three questions: arrive, complete, up to date */}
            <DataQualitySection current={current} />

            {/* 2. where the leads get lost: per country */}
            <section>
                <SectionHeading title="Per land" subtitle="Platform → HubSpot per land. Zo zie je in welk land leads verdwijnen">
                    <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
                        {COUNTRIES.map((c) => {
                            const f = current.countries[c.code];
                            return (
                                <ChannelColumn key={c.code} name={c.naam} icon={<Flag code={c.code} />}>
                                    <Gap label="Meta → HubSpot" platform={f.metaLeads} platformName="Meta" hubspot={f.hubspotMetaLeads} />
                                    <Gap
                                        label="Google Ads + Microsoft (GA4) → HubSpot"
                                        platform={f.googleAdsLeads + f.microsoftLeads}
                                        platformName="Google Ads en Microsoft"
                                        hubspot={f.hubspotGoogleAdsLeads}
                                    />
                                    <Gap label="Google organisch (GA4) → HubSpot" platform={f.googleOrganischLeads} platformName="Google organisch" hubspot={f.hubspotOrganicLeads} />
                                </ChannelColumn>
                            );
                        })}
                    </div>
                </SectionHeading>
            </section>

            {/* 3. where the HubSpot leads come from, in detail */}
            <LeadSourcesSection start={start} end={end} />

            {/* 3b. who put the appointment in HubSpot: the customer (form, booking link) or sales */}
            <AppointmentSourcesSection start={start} end={end} />

            {/* 4. how each source counts */}
            <section>
                <SectionHeading title="Zo tellen de bronnen" subtitle="Waarom Meta, Google Ads, Microsoft, GA4 en HubSpot nooit precies hetzelfde aantal leads geven">
                    <div className={`overflow-x-auto ${CARD}`}>
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className={`border-b border-white/10 ${TEXT_META}`}>
                                    <th className="px-5 py-3 font-medium">Bron</th>
                                    <th className="px-5 py-3 font-medium">Wat telt als lead</th>
                                    <th className="px-5 py-3 font-medium">Land</th>
                                    <th className="px-5 py-3 font-medium">Waarom het afwijkt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10">
                                {DEFINITIONS.map((d) => (
                                    <tr key={d.source} className="align-top">
                                        <td className="whitespace-nowrap px-5 py-3 font-semibold text-gray-900">{d.source}</td>
                                        <td className="px-5 py-3 text-gray-500">{d.counts}</td>
                                        <td className="px-5 py-3 text-gray-500">{d.country}</td>
                                        <td className="px-5 py-3 text-gray-500">{d.differs}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </SectionHeading>
            </section>
        </main>
    );
}