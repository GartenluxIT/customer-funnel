import { connection } from "next/server";
import { Suspense } from "react";
import { getGoogleAdsAccounts, type AdsAccount, type AdsMetrics } from "@/lib/google-ads";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import KpiCard from "@/components/ui/KpiCard";
import PeriodCard from "@/components/ui/PeriodCard";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import CampagneTabel from "@/components/google-ads/CampagneTabel";
import Verdeling from "@/components/ui/Verdeling";
import Flag from "@/components/ui/Flag";
import GoogleIcon from "@/components/icons/GoogleIcon";
import { GA_SITES, getGoogleLeadsPerCountry, type GaSite } from "@/lib/google-analytics";
import MetricIcon, { ANALYTICS_KLEUREN, GOOGLE_KLEUREN, iconVoorActie, type MetricSoort } from "@/components/icons/MetricIcon";
import PageLoading from "@/components/ui/PageLoading";

const gaSites = (Object.keys(GA_SITES) as GaSite[]).filter(
    (s) => GA_SITES[s].propertyId && GA_SITES[s].inTotaal
);

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });



const CARDS = [
    { label: "Kosten", key: "spend", format: "currency", higherIsBetter: false, icon: "kosten" },
    { label: "Conversies", key: "conversions", format: "number", icon: "conversies" },
    { label: "Kosten per conversie", key: "costPerConversion", format: "currency", higherIsBetter: false, icon: "kostenPerConversie" },
    { label: "Conversieratio", key: "conversionRate", format: "percent", icon: "conversieratio" },
    { label: "Klikken", key: "clicks", format: "number", icon: "klikken" },
    { label: "Impressies", key: "impressions", format: "number", icon: "impressies" },
    { label: "CTR", key: "ctr", format: "percent", icon: "ctr" },
    { label: "CPC", key: "cpc", format: "currency", higherIsBetter: false, icon: "cpc" },
] as const satisfies readonly {
    label: string;
    key: keyof AdsMetrics;
    format: "currency" | "number" | "percent";
    higherIsBetter?: boolean;
    icon: MetricSoort;
}[];

export default function GoogleAdsPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
    return (
        <Suspense fallback={<PageLoading message="Kosten en campagnes ophalen uit Google Ads…" cards={8} />}>
            <GoogleAdsContent searchParams={searchParams} />
        </Suspense>
    );
}

/** Ads-verkeer volgens Analytics, per land opgeteld over de sites. */
async function analyticsPerLand(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((s) => getGoogleLeadsPerCountry(start, end, s)));
    const uit: Record<string, { leads: number; sessies: number; afspraken: number }> = {};
    for (const perLand of perSite) {
        for (const [land, c] of Object.entries(perLand)) {
            const r = (uit[land] ??= { leads: 0, sessies: 0, afspraken: 0 });
            r.leads += c.adsLeads;
            r.sessies += c.adsSessies;
            r.afspraken += c.adsAfspraken;
        }
    }
    return uit;
}

async function GoogleAdsContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
    await connection();
    const { start, end, compare } = resolvePeriods(await searchParams);

    const [accounts, vorigeAccounts, ga, gaVorig] = await Promise.all([
        getGoogleAdsAccounts(start, end),
        compare ? getGoogleAdsAccounts(compare.start, compare.end) : null,
        analyticsPerLand(start, end),
        compare ? analyticsPerLand(compare.start, compare.end) : null,
    ]);

    const vorig = (a: AdsAccount) => vorigeAccounts?.find((v) => v.id === a.id && !v.fout);
    const totaal = accounts.reduce((som, a) => som + a.totaal.spend, 0);

    return (
        <main className="mx-auto w-full max-w-5xl px-6 py-8">
            <div className="mb-8">
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>

            <SectionHeading
                title="Google Ads"
                subtitle={`${accounts.length} account(s) · rechtstreeks uit Google Ads`}
                icon={<GoogleIcon />}
                aside={
                    <>
                        <p className="text-xs text-gray-500">Totale kosten</p>
                        <p className="text-xl font-semibold text-gray-900">{euro.format(totaal)}</p>
                    </>
                }
            />

            {accounts.map((account) => {
                const v = vorig(account);
                const gaNu = account.land ? ga[account.land] : undefined;
                const gaToen = account.land ? gaVorig?.[account.land] : undefined;

                return (
                    <Section
                        key={account.id}
                        title={account.naam}
                        icon={account.land ? <Flag code={account.land} /> : <GoogleIcon />}
                        iconClassName={account.land ? "flex h-6 w-7 items-center" : "h-6 w-6"}
                    >
                        {account.fout ? (
                            <p className="rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-gray-900">
                                De cijfers van dit account konden niet worden opgehaald. De foutmelding staat in de logs.
                            </p>
                        ) : (
                            <>
                                {/* Google Ads zelf */}
                                <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {CARDS.map((c) => (
                                        <KpiCard
                                            key={c.key}
                                            label={c.label}
                                            value={account.totaal[c.key]}
                                            previous={v?.totaal[c.key]}
                                            format={c.format}
                                            higherIsBetter={"higherIsBetter" in c ? c.higherIsBetter : true}
                                            icon={<MetricIcon soort={c.icon} colors={GOOGLE_KLEUREN} />}
                                        />
                                    ))}
                                </div>

                                {/* Volgens Google Analytics */}
                                {gaNu && (
                                    <>
                                        <h3 className="mb-2 text-base font-semibold text-gray-900">Volgens Google Analytics</h3>
                                        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                                            <KpiCard
                                                label="Leads uit Google Ads"
                                                value={gaNu.leads}
                                                previous={gaToen?.leads}
                                                format="number"
                                                icon={<MetricIcon soort="conversies" colors={ANALYTICS_KLEUREN} />}
                                            />
                                            <KpiCard
                                                label="Kosten per lead"
                                                value={gaNu.leads ? account.totaal.spend / gaNu.leads : 0}
                                                previous={v && gaToen?.leads ? v.totaal.spend / gaToen.leads : undefined}
                                                format="currency"
                                                higherIsBetter={false}
                                                icon={<MetricIcon soort="kostenPerConversie" colors={ANALYTICS_KLEUREN} />}
                                            />
                                            <KpiCard
                                                label="Afspraakaanvragen uit Google Ads"
                                                value={gaNu.afspraken}
                                                previous={gaToen?.afspraken}
                                                format="number"
                                                icon={<MetricIcon soort="afspraak" colors={ANALYTICS_KLEUREN} />}
                                            />
                                            <KpiCard
                                                label="Sessies uit Google Ads"
                                                value={gaNu.sessies}
                                                previous={gaToen?.sessies}
                                                format="number"
                                                icon={<MetricIcon soort="sessie" colors={ANALYTICS_KLEUREN} />}
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Conversies per actie */}
                                {account.perActie.length > 0 && (
                                    <>
                                        <h3 className="mb-2 text-base font-semibold text-gray-900">Conversies per actie</h3>
                                        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                                            {account.perActie.map((actie) => (
                                                <KpiCard
                                                    key={actie.naam}
                                                    label={actie.naam}
                                                    value={actie.conversies}
                                                    previous={v ? (v.perActie.find((x) => x.naam === actie.naam)?.conversies ?? 0) : undefined}
                                                    format="number"
                                                    icon={<MetricIcon soort={iconVoorActie(actie.naam)} colors={GOOGLE_KLEUREN} />}
                                                />
                                            ))}
                                        </div>
                                    </>
                                )}

                                <h3 className="mb-2 text-base font-semibold text-gray-900">Conversies per apparaat</h3>
                                <div className="mb-6">
                                    <Verdeling data={account.perApparaat} />
                                </div>

                                <h3 className="mb-2 text-base font-semibold text-gray-900">Campagnes</h3>
                                <CampagneTabel campagnes={account.campagnes} />
                            </>
                        )}
                    </Section>
                );
            })}
        </main>
    );
}

