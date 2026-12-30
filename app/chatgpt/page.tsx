import { connection } from "next/server";
import type { AdsMetrics } from "@/lib/google/google-ads";
import { CHATGPT_CONFIGURED, getChatgptReport, type ChatgptCountry } from "@/lib/chatgpt/chatgpt-ads";
import { resolvePeriods, toISO, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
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
import { LOADING } from "@/components/ui/loadingLayouts";
import ChannelColumn from "@/components/overview/ChannelColumn";
import FunnelRow from "@/components/hubspot/FunnelRow";
import CampagneTabel from "@/components/google-ads/CampagneTabel";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";

const CHATGPT = "#10A37F";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={CHATGPT} />;

type CardDef = {
  label: string;
  format: "number" | "percent" | "currency";
  higherIsBetter?: boolean;
  icon: MetricSoort;
  value: (m: AdsMetrics) => number;
};

/** Same KPIs and layout as the Google Ads and Microsoft pages, as far as ChatGPT Ads has them. */
const GROUPS: { name: string; question: string; conversions?: boolean; cards: CardDef[] }[] = [
  {
    name: "Zien & klikken",
    question: "bereiken we de juiste mensen in ChatGPT, en klikken ze",
    cards: [
      { label: "Kosten", format: "currency", higherIsBetter: false, icon: "kosten", value: (m) => m.spend },
      { label: "Vertoningen", format: "number", icon: "impressies", value: (m) => m.impressions },
      { label: "Klikken", format: "number", icon: "klikken", value: (m) => m.clicks },
      { label: "Klikratio (CTR)", format: "percent", icon: "ctr", value: (m) => m.ctr },
      { label: "Kosten per klik", format: "currency", higherIsBetter: false, icon: "cpc", value: (m) => (m.clicks ? m.cpc : NaN) },
    ],
  },
  {
    name: "Lead worden",
    question: "doet de bezoeker een aanvraag (volgens ChatGPT Ads)",
    conversions: true,
    cards: [
      { label: "Conversies", format: "number", icon: "conversies", value: (m) => m.conversions },
      { label: "Conversieratio", format: "percent", icon: "conversieratio", value: (m) => m.conversionRate },
      { label: "Kosten per conversie", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (m) => (m.conversions ? m.costPerConversion : NaN) },
    ],
  },
];

const SUMMARY: CardDef[] = [GROUPS[0].cards[0], GROUPS[1].cards[0], GROUPS[1].cards[2], GROUPS[0].cards[3]];

export default function ChatgptPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <PageSuspense fallback={<PageLoading {...LOADING.chatgpt} progress={<SourceProgress sources={["chatgpt"]} message="Cijfers ophalen bij ChatGPT Ads…" />} />}>
      <ChatgptContent searchParams={searchParams} />
    </PageSuspense>
  );
}

async function ChatgptContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);
  const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

  if (!CHATGPT_CONFIGURED) {
    releaseSources(); // nothing to fetch: the loading lines stop waiting
    return (
      <main className="dashboard-page">
        <Notice tone="warning">
          ChatGPT Ads is nog niet gekoppeld. Zet OPENAI_ADS_API_KEY in .env.local en in Vercel, en herstart de server.
        </Notice>
      </main>
    );
  }

  const [report, before] = await Promise.all([
    track("chatgpt", getChatgptReport(toISO(start), toISO(end))),
    compare ? track("chatgpt", getChatgptReport(toISO(compare.start), toISO(compare.end))) : null,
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

  const t = report.totaal;
  const tb = before?.totaal;
  const previousOf = (c: ChatgptCountry) => before?.countries.find((b) => b.code === c.code)?.totaal;
  const step = (label: string, kind: MetricSoort, pick: (m: AdsMetrics) => number) => ({
    label,
    value: pick(t),
    icon: icon(kind),
    comparisons: tb ? comparisons.map((c) => ({ label: c.label, value: pick(tb) })) : undefined,
  });

  const countries = report.countries;
  const cols = countries.length >= 3 ? "xl:grid-cols-3" : countries.length === 2 ? "md:grid-cols-2" : "";
  const known = (code: string) => /^[A-Z]{2}$/.test(code);

  return (
    <main className="dashboard-page">
      <PeriodCard period={{ start, end }} comparisons={comparisons} />

      {report.errors.length > 0 && (
        <Notice tone="warning" className="mt-6">
          Niet alles kon worden opgehaald bij ChatGPT Ads: {report.errors.join(" · ").slice(0, 400)}
        </Notice>
      )}

      {/* 1. the four numbers a CEO asks for */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SUMMARY.map((def) => card(def, t, tb, true))}
      </div>

      {/* 2. the journey as far as ChatGPT Ads sees it */}
      <SectionHeading title="Van vertoning tot conversie" subtitle="Alle campagnes samen. Tussen de stappen: hoeveel procent doorgaat">
        <FunnelRow
          size="default"
          steps={[
            step("Vertoningen", "impressies", (m) => m.impressions),
            step("Klikken", "klikken", (m) => m.clicks),
            step("Conversies", "conversies", (m) => m.conversions),
          ]}
        />
        <Notice className="mt-3">
          Conversies volgens ChatGPT Ads: via de ChatGPT Ads-pixel op de website of de Conversions API. Zonder een van die twee blijven
          conversies op 0. Leads en afspraken uit HubSpot volgen zodra we weten met welke bron ChatGPT-leads in HubSpot binnenkomen.
        </Notice>
      </SectionHeading>

      {/* 3. per step of the journey, the countries side by side */}
      {countries.length > 0 &&
        GROUPS.map((g) => (
          <section key={g.name}>
            <SectionHeading title={g.name} subtitle={`${g.question} · per land`}>
              {g.conversions && !report.countryConversions ? (
                <Notice>ChatGPT Ads geeft (nog) geen conversies per land. De totalen staan bovenaan.</Notice>
              ) : (
                <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${cols}`}>
                  {countries.map((c) => (
                    <ChannelColumn
                      key={c.code}
                      name={known(c.code) ? `ChatGPT ${c.code}` : c.code}
                      icon={known(c.code) ? <Flag code={c.code} /> : undefined}
                      colour={known(c.code) ? undefined : CHATGPT}
                    >
                      <div className={`grid grid-cols-1 gap-3 ${countries.length <= 2 ? "xl:grid-cols-2" : "2xl:grid-cols-2"}`}>{g.cards.map((def) => card(def, c.totaal, previousOf(c)))}</div>
                    </ChannelColumn>
                  ))}
                </div>
              )}
            </SectionHeading>
          </section>
        ))}

      {/* 4. campaigns */}
      <div className="mt-12">
        <Section title="Campagnes">
          {report.campagnes.length > 0 ? (
            <CampagneTabel campagnes={report.campagnes} />
          ) : (
            <Notice>Geen campagnes met vertoningen in deze periode.</Notice>
          )}
        </Section>
      </div>
    </main>
  );
}
