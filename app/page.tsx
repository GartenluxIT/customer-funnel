import { connection } from "next/server";
import { Suspense } from "react";
import { getAllLeads, getShowroomVisitorCount } from "@/lib/hubspot";
import { resolvePeriods, toISO, type PeriodParams } from "@/lib/dates";
import { GA_SITES, getGoogleAdsCost, getGoogleLeadsPerCountry, type GaSite } from "@/lib/google-analytics";

import PeriodCard from "@/components/PeriodCard";
import KpiCard from "@/components/KpiCard";
import FacebookIcon from "@/components/FacebookIcon";
import HubSpotIcon from "@/components/HubSpotIcon";
import GoogleIcon from "@/components/GoogleIcon";
import DashboardIcon from "@/components/DashboardIcon";
import { getMetaPerCountry } from "@/lib/meta";
import { landen } from "@/lib/meta";

// alleen sites waarvan het property-ID is ingevuld

const gaSites = (Object.keys(GA_SITES) as GaSite[]).filter(
  (site) => GA_SITES[site].propertyId && GA_SITES[site].inTotaal
);

async function getGoogleLeadTotals(start: Date, end: Date) {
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

async function getGoogleAdsCostTotal(start: Date, end: Date) {
  const perSite = await Promise.all(gaSites.map((site) => getGoogleAdsCost(start, end, site)));
  return perSite.reduce((som, kosten) => som + kosten, 0);
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Dashboard laden...</main>}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<PeriodParams>;
}) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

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
    getGoogleAdsCostTotal(start, end),
    compare ? getGoogleAdsCostTotal(compare.start, compare.end) : null,
  ]);

  const metaLeads = (
    period: Awaited<ReturnType<typeof getMetaPerCountry>> | null,
  ) => period
      ? Object.values(period).reduce((total, metrics) => total + metrics.leads, 0)
      : 0;

  const cards = [
    // { label: "Spend", key: "spend", format: "currency", higherIsBetter: false },
    {
      label: "Lifecyclestage leads HubSpot",
      key: "leadsHS",
      value: leadsPerBron.length,
      previous: previousLeads?.length,
      format: "number",
      icon: <HubSpotIcon />,
    },
    {
      label: "Showroombezoekers",
      key: "showroomVisitors",
      value: showroomVisitors,
      previous: previousShowroomVisitors ?? undefined,
      format: "number",
      icon: <HubSpotIcon />,
    },
    {
      label: "Meta leads",
      key: "leadsFB",
      value: metaLeads(nu),
      previous: vorig ? metaLeads(vorig) : undefined,
      format: "number",
      icon: <FacebookIcon />,
    },
    {
      label: "Google Ads leads",
      key: "leadsGoogleAds",
      value: google.ads,
      previous: previousGoogle?.ads,
      format: "number",
      icon: <GoogleIcon />,
    },
    {
      label: "Google organisch leads",
      key: "leadsGoogleOrganic",
      value: google.organisch,
      previous: previousGoogle?.organisch,
      format: "number",
      icon: <GoogleIcon />,
    },
    {
      label: "Afspraakaanvragen via Google Ads",
      key: "afsprakenGoogleAds",
      value: google.adsAfspraken,
      previous: previousGoogle?.adsAfspraken,
      format: "number",
      icon: <GoogleIcon />,
    },
    // { label: "Cost per Lead", key: "cpl", format: "currency", higherIsBetter: false },
    // { label: "Conversieratio", key: "conversieratio", format: "percent" },
    // { label: "Impressies", key: "impressions", format: "number" },
    // { label: "Klikken", key: "clicks", format: "number" },
    // { label: "CTR", key: "ctr", format: "percent" },
    // { label: "CPC", key: "cpc", format: "currency", higherIsBetter: false },
  ] as const;

  const metaSpend = landen.reduce((total, land) => total + nu[land.code].spend, 0);
  const previousMetaSpend = vorig
    ? landen.reduce((total, land) => total + vorig[land.code].spend, 0)
    : undefined;

  const totalSpend = metaSpend + googleCost;
  const previousTotalSpend =
    previousMetaSpend !== undefined && previousGoogleCost !== null
      ? previousMetaSpend + previousGoogleCost
      : undefined;

  return (
    <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">
      <div className="mb-6">
        <PeriodCard period={{ start, end }} compare={compare} />
      </div>


      <div className="grid grid-cols-1 gap-4 bg-gray-100 md:grid-cols-2">
        {cards.map((c) => (
          <KpiCard
            key={c.key}
            label={c.label}
            value={c.value}
            previous={c.previous}
            format={c.format}
            higherIsBetter={true}
            icon={c.icon}
          />
        ))}
      </div>
      <div className="mb-6 pt-6">
        <KpiCard
          label="Totale marketing spend (Meta + Google Ads)"
          value={totalSpend}
          previous={previousTotalSpend}
          format="currency"
          higherIsBetter={false}
          icon={<DashboardIcon />}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <KpiCard
          label="Meta spend"
          value={metaSpend}
          previous={previousMetaSpend}
          format="currency"
          higherIsBetter={false}
          icon={<FacebookIcon />}
        />
        <KpiCard
          label="Google Ads spend"
          value={googleCost}
          previous={previousGoogleCost ?? undefined}
          format="currency"
          higherIsBetter={false}
          icon={<GoogleIcon />}
        />
      </div>

    </main >
  );
}