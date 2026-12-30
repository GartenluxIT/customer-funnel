import { connection } from "next/server";
import { type AdsAccount, type AdsMetrics } from "@/lib/google/google-ads";
import { MS_ACCOUNTS, getMicrosoftAccounts } from "@/lib/microsoft/microsoft-ads";
import { resolvePeriods, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard from "@/components/ui/KpiCard";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import Flag from "@/components/ui/Flag";
import PageLoading from "@/components/ui/PageLoading";
import PageSuspense from "@/components/loading/PageSuspense";
import SourceProgress from "@/components/loading/SourceProgress";
import { releaseSources, track } from "@/lib/source-progress";
import Verdeling from "@/components/ui/Verdeling";
import ChannelColumn from "@/components/overview/ChannelColumn";
import FunnelRow from "@/components/hubspot/FunnelRow";
import CampagneTabel from "@/components/google-ads/CampagneTabel";
import MicrosoftAdsSection from "@/components/microsoft/MicrosoftAdsSection";
import { parseGoogleAdSort } from "@/components/google-ads/GoogleAdsSection";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import { LOADING } from "@/components/ui/loadingLayouts";

const MICROSOFT = "#0078D4";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={MICROSOFT} />;

type CardDef = {
  label: string;
  format: "number" | "percent" | "currency";
  higherIsBetter?: boolean;
  icon: MetricSoort;
  value: (m: AdsMetrics) => number;
};

/**
 * Same KPIs and layout as the Google Ads page, as far as Microsoft has them.
 * Not (yet) here: leads per GA4 and the HubSpot journey, because neither splits Microsoft from Google yet.
 */
const GROUPS: { name: string; question: string; cards: CardDef[] }[] = [
  {
    name: "Zien & klikken",
    question: "bereiken we de juiste zoekers, en klikken ze",
    cards: [
      { label: "Kosten", format: "currency", higherIsBetter: false, icon: "kosten", value: (m) => m.spend },
      { label: "Vertoningen", format: "number", icon: "impressies", value: (m) => m.impressions },
      { label: "Klikken", format: "number", icon: "klikken", value: (m) => m.clicks },
      { label: "Klikratio (CTR)", format: "percent", icon: "ctr", value: (m) => m.ctr },
      { label: "Kosten per klik", format: "currency", higherIsBetter: false, icon: "cpc", value: (m) => m.cpc },
    ],
  },
  {
    name: "Lead worden",
    question: "doet de bezoeker een aanvraag (volgens Microsoft Advertising)",
    cards: [
      { label: "Conversies", format: "number", icon: "conversies", value: (m) => m.conversions },
      { label: "Conversieratio", format: "percent", icon: "conversieratio", value: (m) => m.conversionRate },
      { label: "Kosten per conversie", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (m) => m.costPerConversion },
    ],
  },
];

const SUMMARY: CardDef[] = [GROUPS[0].cards[0], GROUPS[1].cards[0], GROUPS[1].cards[2], GROUPS[0].cards[3]];

/** All accounts added up; the rates are worked out again from the totals. */
function addUp(accounts: AdsAccount[]): AdsMetrics {
  const ok = accounts.filter((a) => !a.fout);
  const s = (k: "spend" | "clicks" | "impressions" | "conversions") => ok.reduce((t, a) => t + a.totaal[k], 0);
  const spend = s("spend");
  const clicks = s("clicks");
  const impressions = s("impressions");
  const conversions = s("conversions");
  return {
    spend,
    clicks,
    impressions,
    conversions,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    cpc: clicks ? spend / clicks : 0,
    costPerConversion: conversions ? spend / conversions : 0,
    conversionRate: clicks ? (conversions / clicks) * 100 : 0,
  };
}

export default function MicrosoftPage({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
  return (
    <PageSuspense fallback={<PageLoading {...LOADING.microsoft} progress={<SourceProgress sources={["microsoft"]} message="Rapporten ophalen bij Microsoft Advertising…" />} />}>
      <MicrosoftContent searchParams={searchParams} />
    </PageSuspense>
  );
}

async function MicrosoftContent({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
  await connection();
  const params = await searchParams;
  const { start, end, compare } = resolvePeriods(params);
  const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

  if (MS_ACCOUNTS.length === 0) {
    releaseSources(); // nothing to fetch: the loading lines stop waiting
    return (
      <main className="dashboard-page">
        <Notice tone="warning">
          Nog geen Microsoft-accounts ingesteld. Zet MSADS_ACCOUNTS (bijv. &quot;187654321:DE&quot;) en de andere
          MSADS-variabelen in .env.local en in Vercel.
        </Notice>
      </main>
    );
  }

  const [accounts, before] = await Promise.all([
    track("microsoft", getMicrosoftAccounts(start, end)),
    compare ? track("microsoft", getMicrosoftAccounts(compare.start, compare.end)) : null,
  ]);

  const card = (def: CardDef, m: AdsMetrics, mBefore: AdsMetrics | undefined, large = false) => (
    <KpiCard
      key={def.label}
      size={large ? "large" : "default"}
      label={def.label}
      value={def.value(m)}
      format={def.format}
      higherIsBetter={def.higherIsBetter ?? true}
      icon={icon(def.icon)}
      comparisons={mBefore ? comparisons.map((c) => ({ label: c.label, value: def.value(mBefore) })) : undefined}
    />
  );

  const t = addUp(accounts);
  const tb = before ? addUp(before) : undefined;
  const previousOf = (a: AdsAccount) => before?.find((b) => b.id === a.id && !b.fout)?.totaal;
  const step = (label: string, kind: MetricSoort, pick: (m: AdsMetrics) => number) => ({
    label,
    value: pick(t),
    icon: icon(kind),
    comparisons: tb ? comparisons.map((c) => ({ label: c.label, value: pick(tb) })) : undefined,
  });

  const cols = accounts.length >= 3 ? "xl:grid-cols-3" : accounts.length === 2 ? "md:grid-cols-2" : "";
  const column = (a: AdsAccount, children: React.ReactNode) => (
    <ChannelColumn key={a.id} name={a.naam} icon={a.land ? <Flag code={a.land} /> : undefined} colour={a.land ? undefined : MICROSOFT}>
      {a.fout ? <Notice tone="warning">De cijfers van dit account konden niet worden opgehaald: {a.fout.slice(0, 200)}</Notice> : children}
    </ChannelColumn>
  );

  return (
    <main className="dashboard-page">
      <PeriodCard period={{ start, end }} comparisons={comparisons} />

      {/* 1. the four numbers a CEO asks for */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SUMMARY.map((def) => card(def, t, tb, true))}
      </div>

      {/* 2. the journey as far as Microsoft sees it */}
      <SectionHeading title="Van zoekopdracht tot conversie" subtitle="Alle accounts samen. Tussen de stappen: hoeveel procent doorgaat">
        <FunnelRow
          size="default"
          steps={[
            step("Vertoningen", "impressies", (m) => m.impressions),
            step("Klikken", "klikken", (m) => m.clicks),
            step("Conversies", "conversies", (m) => m.conversions),
          ]}
        />
        <Notice className="mt-3">
          Conversies volgens Microsoft Advertising (UET-tag). Afspraken en offertes uit HubSpot volgen zodra HubSpot Microsoft-
          leads apart herkent; nu vallen ze samen met Google Ads onder &quot;betaald zoeken&quot;.
        </Notice>
      </SectionHeading>

      {/* 3. per step of the journey, the accounts side by side */}
      {GROUPS.map((g) => (
        <section key={g.name}>
          <SectionHeading title={g.name} subtitle={g.question}>
            <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${cols}`}>
              {accounts.map((a) =>
                column(
                  a,
                  <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
                    {g.cards.map((def) => card(def, a.totaal, previousOf(a)))}
                  </div>
                )
              )}
            </div>
          </SectionHeading>
        </section>
      ))}

      {/* 4. on which device */}
      <SectionHeading title="Conversies per apparaat">
        <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${cols}`}>
          {accounts.map((a) => column(a, <Verdeling data={a.perApparaat} />))}
        </div>
      </SectionHeading>

      {/* 5. the ads themselves */}
      <MicrosoftAdsSection start={start} end={end} sort={parseGoogleAdSort(params.ads)} params={params} />

      {/* 6. campaigns */}
      <div className="mt-12">
        {accounts
          .filter((a) => !a.fout)
          .map((a) => (
            <Section key={a.id} title={`Campagnes · ${a.naam}`} icon={a.land ? <Flag code={a.land} /> : undefined} iconClassName="flex h-6 w-7 items-center">
              <CampagneTabel campagnes={a.campagnes} />
            </Section>
          ))}
      </div>
    </main>
  );
}
