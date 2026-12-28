import { connection } from "next/server";
import { Suspense } from "react";
import { getGoogleAdsAccounts, type AdsAccount } from "@/lib/google/google-ads";
import { getGoogleAdsLeadsByCountry } from "@/lib/metrics/kerncijfers";
import {
    buildFunnel,
    channelOf,
    countryOf,
    emptyFunnel,
    getFunnelContacts,
    getPropertyOptions,
    groupBy,
    type Funnel,
} from "@/lib/hubspot/hubspot-funnel";
import { resolvePeriods, toISO, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard from "@/components/ui/KpiCard";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import Flag from "@/components/ui/Flag";
import PageLoading from "@/components/ui/PageLoading";
import Verdeling from "@/components/ui/Verdeling";
import ChannelColumn from "@/components/overview/ChannelColumn";
import FunnelRow from "@/components/hubspot/FunnelRow";
import CampagneTabel from "@/components/google-ads/CampagneTabel";
import MetricIcon, { GOOGLE_KLEUREN, iconVoorActie, type MetricSoort } from "@/components/icons/MetricIcon";
import GoogleAdsSection, { parseGoogleAdSort } from "@/components/google-ads/GoogleAdsSection";
import { LOADING } from "@/components/ui/loadingLayouts";

const icon = (kind: MetricSoort) => <MetricIcon soort={kind} colors={GOOGLE_KLEUREN} />;

/** One column: what Google Ads, GA4 and HubSpot say about one account (= one country). */
type Figures = {
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
    gaLeads: number;
    gaAppointments: number;
    gaSessions: number;
    journey: Funnel;
};

type CardDef = {
    label: string;
    format: "number" | "percent" | "currency";
    higherIsBetter?: boolean;
    icon: MetricSoort;
    value: (f: Figures) => number;
};

const ratio = (a: number, b: number) => (b ? a / b : 0);

/** The KPIs along the customer journey. Each group is a row, each account (country) a column. */
const GROUPS: { name: string; question: string; cards: CardDef[] }[] = [
    {
        name: "Zien & klikken",
        question: "bereiken we de juiste zoekers, en klikken ze",
        cards: [
            { label: "Kosten", format: "currency", higherIsBetter: false, icon: "kosten", value: (f) => f.spend },
            { label: "Vertoningen", format: "number", icon: "impressies", value: (f) => f.impressions },
            { label: "Klikken", format: "number", icon: "klikken", value: (f) => f.clicks },
            { label: "Klikratio (CTR)", format: "percent", icon: "ctr", value: (f) => ratio(f.clicks, f.impressions) * 100 },
            { label: "Kosten per klik", format: "currency", higherIsBetter: false, icon: "cpc", value: (f) => ratio(f.spend, f.clicks) },
        ],
    },
    {
        name: "Lead worden",
        question: "vult de bezoeker het formulier in (volgens Google Ads en volgens GA4)",
        cards: [
            { label: "Conversies (Google Ads)", format: "number", icon: "conversies", value: (f) => f.conversions },
            { label: "Conversieratio", format: "percent", icon: "conversieratio", value: (f) => ratio(f.conversions, f.clicks) * 100 },
            { label: "Kosten per conversie", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (f) => ratio(f.spend, f.conversions) },
            { label: "Leads (GA4)", format: "number", icon: "conversies", value: (f) => f.gaLeads },
            { label: "Kosten per lead (GA4)", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (f) => ratio(f.spend, f.gaLeads) },
        ],
    },
    {
        name: "Klant worden",
        question: "wat wordt er in HubSpot van de leads (bron: betaald zoeken)",
        cards: [
            { label: "Leads in HubSpot", format: "number", icon: "klant", value: (f) => f.journey.leads },
            { label: "Leads met afspraak", format: "percent", icon: "afspraak", value: (f) => ratio(f.journey.appointment, f.journey.leads) * 100 },
            { label: "Kosten per afspraak", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (f) => ratio(f.spend, f.journey.appointment) },
            { label: "Offerte verstuurd", format: "number", icon: "formulier", value: (f) => f.journey.quote },
        ],
    },
];

const SUMMARY: CardDef[] = [
    GROUPS[0].cards[0], // kosten
    GROUPS[1].cards[3], // leads (GA4)
    GROUPS[1].cards[4], // kosten per lead (GA4)
    GROUPS[2].cards[2], // kosten per afspraak
];

function addUp(list: Figures[]): Figures {
    const journey = emptyFunnel();
    for (const f of list) for (const k of Object.keys(journey) as (keyof Funnel)[]) journey[k] += f.journey[k];
    const sum = (k: Exclude<keyof Figures, "journey">) => list.reduce((s, f) => s + f[k], 0);
    return {
        spend: sum("spend"),
        impressions: sum("impressions"),
        clicks: sum("clicks"),
        conversions: sum("conversions"),
        gaLeads: sum("gaLeads"),
        gaAppointments: sum("gaAppointments"),
        gaSessions: sum("gaSessions"),
        journey,
    };
}

/** Google Ads per account, with GA4 and HubSpot for the country of that account. */
async function loadPeriod(start: Date, end: Date) {
    const [accounts, ga, contacts, statusLabels] = await Promise.all([
        getGoogleAdsAccounts(start, end),
        getGoogleAdsLeadsByCountry(start, end),
        getFunnelContacts(toISO(start), toISO(end)),
        getPropertyOptions("hs_lead_status"),
    ]);
    const byCountry = groupBy(
        contacts.filter((c) => channelOf(c) === "googleAds"),
        countryOf
    );

    const perAccount = Object.fromEntries(
        accounts.map((a) => {
            const land = a.land ?? "onbekend";
            const g = ga[land] ?? { leads: 0, appointments: 0, sessions: 0 };
            const figures: Figures = {
                spend: a.totaal.spend,
                impressions: a.totaal.impressions,
                clicks: a.totaal.clicks,
                conversions: a.totaal.conversions,
                gaLeads: g.leads,
                gaAppointments: g.appointments,
                gaSessions: g.sessions,
                journey: buildFunnel(byCountry[land] ?? [], statusLabels),
            };
            return [a.id, figures];
        })
    ) as Record<string, Figures>;

    return { accounts, perAccount, total: addUp(Object.values(perAccount)) };
}

export default function GoogleAdsPage({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
    return (
        <Suspense fallback={<PageLoading {...LOADING.googleAds} message="Gegevens ophalen uit Google Ads, Analytics en HubSpot…" />}>
            <GoogleAdsContent searchParams={searchParams} />
        </Suspense>
    );
}

async function GoogleAdsContent({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
    await connection();
    const params = await searchParams;
    const { start, end, compare } = resolvePeriods(params);
    const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

    const [now, before] = await Promise.all([
        loadPeriod(start, end),
        compare ? loadPeriod(compare.start, compare.end) : null,
    ]);

    const card = (def: CardDef, f: Figures, fBefore: Figures | undefined, large = false) => (
        <KpiCard
            key={def.label}
            size={large ? "large" : "default"}
            label={def.label}
            value={def.value(f)}
            format={def.format}
            higherIsBetter={def.higherIsBetter ?? true}
            icon={icon(def.icon)}
            comparisons={fBefore ? comparisons.map((c) => ({ label: c.label, value: def.value(fBefore) })) : undefined}
        />
    );

    const t = now.total;
    const tb = before?.total;
    const step = (label: string, kind: MetricSoort, pick: (f: Figures) => number) => ({
        label,
        value: pick(t),
        icon: icon(kind),
        comparisons: tb ? comparisons.map((c) => ({ label: c.label, value: pick(tb) })) : undefined,
    });

    const accounts = now.accounts;
    const previousAccount = (a: AdsAccount) => before?.accounts.find((b) => b.id === a.id && !b.fout);
    const cols = accounts.length >= 3 ? "xl:grid-cols-3" : accounts.length === 2 ? "md:grid-cols-2" : "";

    /** Header of an account column: the flag of its country and its name. */
    const column = (a: AdsAccount, children: React.ReactNode) => (
        <ChannelColumn
            key={a.id}
            name={a.naam}
            icon={a.land ? <Flag code={a.land} /> : undefined}
            colour={a.land ? undefined : GOOGLE_KLEUREN}
        >
            {a.fout ? <Notice tone="warning">De cijfers van dit account konden niet worden opgehaald.</Notice> : children}
        </ChannelColumn>
    );

    return (
        <main className="dashboard-page">
            <PeriodCard period={{ start, end }} comparisons={comparisons} />

            {/* 1. the four numbers a CEO asks for */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {SUMMARY.map((def) => card(def, t, tb, true))}
            </div>

            {/* 2. the whole journey in one row */}
            <SectionHeading title="Van zoekopdracht tot offerte" subtitle="Alle accounts samen. Tussen de stappen: hoeveel procent doorgaat" />
            <FunnelRow
                size="default"
                steps={[
                    step("Vertoningen", "impressies", (f) => f.impressions),
                    step("Klikken", "klikken", (f) => f.clicks),
                    step("Leads (GA4)", "conversies", (f) => f.gaLeads),
                    step("Leads in HubSpot", "klant", (f) => f.journey.leads),
                    step("Leads met afspraak", "afspraak", (f) => f.journey.appointment),
                    step("Offerte verstuurd", "formulier", (f) => f.journey.quote),
                ]}
            />
            <div className="mt-3 flex flex-col gap-1">
                <Notice>
                    Google Ads, GA4 en HubSpot tellen elk op hun eigen manier. Zit er tussen &quot;Leads (GA4)&quot; en &quot;Leads
                    in HubSpot&quot; een groot gat, dan komen leads niet goed met hun bron in HubSpot aan.
                </Notice>
                <Notice>
                    Afspraken en offertes gaan over leads uit deze periode met hun status van nu. Recente leads hebben nog weinig tijd
                    gehad om door te stromen.
                </Notice>
            </div>

            {/* 3. per step of the journey, the accounts side by side */}
            {GROUPS.map((g) => (
                <section key={g.name}>
                    <SectionHeading title={g.name} subtitle={g.question} />
                    <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${cols}`}>
                        {accounts.map((a) =>
                            column(
                                a,
                                <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
                                    {g.cards.map((def) => card(def, now.perAccount[a.id], before?.perAccount[a.id]))}
                                </div>
                            )
                        )}
                    </div>
                </section>
            ))}

            {/* 4. which conversions, on which device */}
            <SectionHeading title="Welke conversies, op welk apparaat" subtitle="Om te zien wat je in Google Ads als doel meetelt" />
            <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${cols}`}>
                {accounts.map((a) => {
                    const prev = previousAccount(a);
                    return column(
                        a,
                        <>
                            {a.perActie.map((actie) => (
                                <KpiCard
                                    key={actie.naam}
                                    label={actie.naam}
                                    value={actie.conversies}
                                    format="number"
                                    icon={<MetricIcon soort={iconVoorActie(actie.naam)} colors={GOOGLE_KLEUREN} />}
                                    comparisons={
                                        prev
                                            ? comparisons.map((c) => ({
                                                label: c.label,
                                                value: prev.perActie.find((x) => x.naam === actie.naam)?.conversies ?? 0,
                                            }))
                                            : undefined
                                    }
                                />
                            ))}
                            <div className="mt-2">
                                <Verdeling data={a.perApparaat} />
                            </div>
                        </>
                    );
                })}
            </div>

            {/* 5. the ads themselves, with a preview */}
            <GoogleAdsSection start={start} end={end} sort={parseGoogleAdSort(params.ads)} params={params} />

            {/* 6. campaigns: where to act */}
            <div className="mt-12">
                {accounts
                    .filter((a) => !a.fout)
                    .map((a) => (
                        <Section
                            key={a.id}
                            title={`Campagnes · ${a.naam}`}
                            icon={a.land ? <Flag code={a.land} /> : undefined}
                            iconClassName="flex h-6 w-7 items-center"
                        >
                            <CampagneTabel campagnes={a.campagnes} />
                        </Section>
                    ))}
            </div>
        </main>
    );
}