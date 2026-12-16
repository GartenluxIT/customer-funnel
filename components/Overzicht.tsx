import { connection } from "next/server";
import { getAllLeads, getShowroomVisitorCount } from "@/lib/hubspot";
import { toISO, type Period } from "@/lib/dates";
import { GA_SITES, getGoogleLeadsPerCountry, type GaSite } from "@/lib/google-analytics";
import { getGoogleAdsSpend } from "@/lib/google-ads";
import { getMetaPerCountry, landen } from "@/lib/meta";
import SectionHeading from "@/components/SectionHeading";
import PeriodCard from "@/components/PeriodCard";
import KpiCard from "@/components/KpiCard";
import EuroIcon from "@/components/icons/EuroIcon";
import LeadsIcon from "@/components/icons/LeadsIcon";
import MetricIcon, { GOOGLE_KLEUREN } from "@/components/icons/MetricIcon";
import KostenKaartjes from "@/components/KostenKaartjes";
import TotaalKosten from "@/components/TotaalKosten";
import OfflineHeading from "@/components/OfflineHeading";

// kleur per kanaal; het symbool zegt wat het kaartje meet
const HUBSPOT = "#FF7A59";
const META = "#1877F2";
const MICROSOFT = "#0078D4";
const CHATGPT = "#10A37F";
const TOTAAL = "#003399";

const gaSites = (Object.keys(GA_SITES) as GaSite[]).filter(
    (site) => GA_SITES[site].propertyId && GA_SITES[site].inTotaal
);

function heleMaanden(start: Date, end: Date) {
    const laatsteDag = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    return start.getUTCDate() === 1 && end.getUTCDate() === laatsteDag;
}

export async function getGoogleLeadTotals(start: Date, end: Date) {
    const perSite = await Promise.all(gaSites.map((site) => getGoogleLeadsPerCountry(start, end, site)));

    let ads = 0, organisch = 0, adsAfspraken = 0, organischAfspraken = 0;
    for (const perLand of perSite) {
        for (const land of Object.values(perLand)) {
            ads += land.adsLeads;
            organisch += land.organischLeads;
            adsAfspraken += land.adsAfspraken;
            organischAfspraken += land.organischAfspraken;
        }
    }
    return { ads, organisch, adsAfspraken, organischAfspraken };
}

export default async function Overzicht({
    start,
    end,
    compare,
    toonKostenUitleg = false,
}: {
    start: Date;
    end: Date;
    compare: Period | null;
    toonKostenUitleg?: boolean;
}) {
    await connection();
    const [
        leadsPerBron, previousLeads,
        showroomVisitors, previousShowroomVisitors,
        nu, vorig,
        google, previousGoogle,
        googleCost, previousGoogleCost,
    ] = await Promise.all([
        getAllLeads(toISO(start), toISO(end)),
        compare ? getAllLeads(toISO(compare.start), toISO(compare.end)) : null,
        getShowroomVisitorCount(toISO(start), toISO(end)),
        compare ? getShowroomVisitorCount(toISO(compare.start), toISO(compare.end)) : null,
        getMetaPerCountry(start, end),
        compare ? getMetaPerCountry(compare.start, compare.end) : null,
        getGoogleLeadTotals(start, end),
        compare ? getGoogleLeadTotals(compare.start, compare.end) : null,
        getGoogleAdsSpend(start, end),
        compare ? getGoogleAdsSpend(compare.start, compare.end) : null,
    ]);

    const metaLeads = (period: Awaited<ReturnType<typeof getMetaPerCountry>> | null) =>
        period ? Object.values(period).reduce((total, metrics) => total + metrics.leads, 0) : 0;

    const cards = [
        {
            label: "Lifecyclestage leads HubSpot",
            key: "leadsHS",
            value: leadsPerBron.length,
            previous: previousLeads?.length,
            icon: <MetricIcon soort="klant" color={HUBSPOT} />,
        },
        {
            label: "Showroombezoekers",
            key: "showroomVisitors",
            value: showroomVisitors,
            previous: previousShowroomVisitors ?? undefined,
            icon: <MetricIcon soort="winkel" color={HUBSPOT} />,
        },
        {
            label: "Meta leads",
            key: "leadsFB",
            value: metaLeads(nu),
            previous: vorig ? metaLeads(vorig) : undefined,
            icon: <MetricIcon soort="conversies" color={META} />,
        },
        {
            label: "Google Ads leads",
            key: "leadsGoogleAds",
            value: google.ads,
            previous: previousGoogle?.ads,
            icon: <MetricIcon soort="conversies" colors={GOOGLE_KLEUREN} />,
        },
        {
            label: "Google organisch leads",
            key: "leadsGoogleOrganic",
            value: google.organisch,
            previous: previousGoogle?.organisch,
            icon: <MetricIcon soort="route" colors={GOOGLE_KLEUREN} />,
        },
        {
            label: "Afspraakaanvragen via Google Ads",
            key: "afsprakenGoogleAds",
            value: google.adsAfspraken,
            previous: previousGoogle?.adsAfspraken,
            icon: <MetricIcon soort="afspraak" colors={GOOGLE_KLEUREN} />,
        },
    ];

    const metaSpend = landen.reduce((total, land) => total + nu[land.code].spend, 0);
    const previousMetaSpend = vorig
        ? landen.reduce((total, land) => total + vorig[land.code].spend, 0)
        : undefined;

    const totalSpend = metaSpend + googleCost;
    const previousTotalSpend =
        previousMetaSpend !== undefined && previousGoogleCost !== null
            ? previousMetaSpend + previousGoogleCost
            : undefined;

    const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

    return (
        <main className="mx-auto w-full max-w-5xl px-6 py-8">
            <div className="mb-6">
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>

            <SectionHeading title="Leads & afspraken" subtitle="HubSpot, Meta en Google" icon={<LeadsIcon />} accent="#E8B84A" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {cards.map((c) => (
                    <KpiCard
                        key={c.key}
                        label={c.label}
                        value={c.value}
                        previous={c.previous}
                        format="number"
                        higherIsBetter={true}
                        icon={c.icon}
                    />
                ))}
            </div>

            <SectionHeading
                title="Online marketingkosten"
                subtitle="Meta en Google Ads, alle landen"
                icon={<EuroIcon />}
                accent="#E8B84A"
                aside={
                    <>
                        <p className="text-xs text-gray-500">Totaal</p>
                        <p className="text-xl font-semibold text-gray-900">{euro.format(totalSpend)}</p>
                    </>
                }
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <KpiCard
                    label="Totale online marketing uitgaven"
                    value={totalSpend}
                    previous={previousTotalSpend}
                    format="currency"
                    higherIsBetter={false}
                    icon={<MetricIcon soort="kosten" color={TOTAAL} />}
                />
                <KpiCard
                    label="Meta spend"
                    value={metaSpend}
                    previous={previousMetaSpend}
                    format="currency"
                    higherIsBetter={false}
                    icon={<MetricIcon soort="kosten" color={META} />}
                />
                <KpiCard
                    label="Google Ads spend"
                    value={googleCost}
                    previous={previousGoogleCost ?? undefined}
                    format="currency"
                    higherIsBetter={false}
                    icon={<MetricIcon soort="kosten" colors={GOOGLE_KLEUREN} />}
                />
                <KpiCard
                    label="Microsoft Ads spend"
                    value={0}
                    format="currency"
                    higherIsBetter={false}
                    icon={<MetricIcon soort="kosten" color={MICROSOFT} />}
                    unavailable="Koppeling volgt nog"
                />
                <KpiCard
                    label="ChatGPT spend"
                    value={0}
                    format="currency"
                    higherIsBetter={false}
                    icon={<MetricIcon soort="kosten" color={CHATGPT} />}
                    unavailable="Koppeling volgt nog"
                />
            </div>

            <OfflineHeading start={start} end={end} />
            <KostenKaartjes start={start} end={end} compare={compare} />

            {toonKostenUitleg && !heleMaanden(start, end) && (
                <p className="mt-2 rounded-sm border border-dashed border-gray-500/30 px-5 py-4 text-xs text-gray-500">
                    Let op bij het vergelijken: de online kosten hierboven (Meta en Google Ads) komen per dag uit de
                    API&apos;s en tellen alle dagen van je periode mee. De offline kosten staan alleen per hele maand
                    in het kostenoverzicht, dus een maand die maar deels in je periode valt, telt daar niet mee. Kies
                    een periode van hele maanden, bijvoorbeeld 1 mei tot en met 30 juni, om beide blokken één op één
                    te vergelijken.
                </p>
            )}

            <SectionHeading
                title="Totale marketingkosten"
                subtitle="Online per dag (API's) + offline & overig per volledige maand (kostenoverzicht)"
                icon={<EuroIcon />}
                accent="#E8B84A"
                aside={<TotaalKosten start={start} end={end} online={totalSpend} />}
            />
        </main>
    );
}