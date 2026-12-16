import { connection } from "next/server";
import { Suspense } from "react";
import { getGoogleAdsAccounts, type AdsAccount, type AdsMetrics } from "@/lib/google-ads";
import { resolvePeriods, type PeriodParams } from "@/lib/dates";
import KpiCard from "@/components/KpiCard";
import PeriodCard from "@/components/PeriodCard";
import Section from "@/components/Section";
import SectionHeading from "@/components/SectionHeading";
import CampagneTabel from "@/components/CampagneTabel";
import Verdeling from "@/components/Verdeling";
import Flag from "@/components/Flag";
import GoogleIcon from "@/components/icons/GoogleIcon";
import MetricIcon, { GOOGLE_KLEUREN, iconVoorActie, type MetricSoort } from "@/components/icons/MetricIcon";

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
        <Suspense fallback={<main className="mx-auto w-full max-w-5xl px-6 py-8">Laden...</main>}>
            <GoogleAdsContent searchParams={searchParams} />
        </Suspense>
    );
}

async function GoogleAdsContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
    await connection();
    const { start, end, compare } = resolvePeriods(await searchParams);

    const [accounts, vorigeAccounts] = await Promise.all([
        getGoogleAdsAccounts(start, end),
        compare ? getGoogleAdsAccounts(compare.start, compare.end) : null,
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
                                {account.perActie.length > 0 && (
                                    <>
                                        <h3 className="mb-2 text-base font-semibold text-gray-900">Conversies per actie</h3>
                                        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                                            {account.perActie.map((actie) => (
                                                <KpiCard
                                                    key={actie.naam}
                                                    label={actie.naam}
                                                    value={actie.conversies}
                                                    previous={
                                                        v ? (v.perActie.find((x) => x.naam === actie.naam)?.conversies ?? 0) : undefined
                                                    }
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
