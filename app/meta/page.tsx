import { connection } from "next/server";
import { getMetaPerCountry, landen, type LandCode, type MetaMetrics } from "@/lib/meta/meta";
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
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import Flag from "@/components/ui/Flag";
import PageLoading from "@/components/ui/PageLoading";
import PageSuspense from "@/components/loading/PageSuspense";
import SourceProgress from "@/components/loading/SourceProgress";
import { track } from "@/lib/source-progress";
import { countIn, noCallFirstIds } from "@/lib/metrics/appointment-split";
import ChannelColumn from "@/components/overview/ChannelColumn";
import FunnelRow from "@/components/hubspot/FunnelRow";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import TopAdsSection, { parseAdSort } from "@/components/meta/TopAdsSection";
import { LOADING } from "@/components/ui/loadingLayouts";

const META = "#1877F2";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={META} />;

/** Meta's figures plus what HubSpot saw happen to the Meta leads (source "betaalde social"). */
type Figures = {
  spend: number;
  impressions: number;
  linkClicks: number;
  leads: number;
  journey: Funnel;
  /** Appointments planned without a call attempt first (appointment-split.ts); null when unknown. */
  noCallFirst: number | null;
};

type CardDef = {
  label: string;
  format: "number" | "percent" | "currency";
  higherIsBetter?: boolean;
  icon: MetricSoort;
  value: (f: Figures) => number;
};

/** NaN when there is nothing to divide by: the card then shows "–" instead of a misleading 0. */
const ratio = (a: number, b: number) => (b ? a / b : NaN);

/**
 * The KPIs grouped along the customer journey: one question per group.
 * Each group is a row, each country a column, so you compare countries side by side.
 */
const GROUPS: { name: string; question: string; cards: CardDef[] }[] = [
  {
    name: "Zien",
    question: "hoeveel mensen bereiken we, en tegen welke prijs",
    cards: [
      { label: "Uitgaven", format: "currency", higherIsBetter: false, icon: "kosten", value: (f) => f.spend },
      { label: "Vertoningen", format: "number", icon: "impressies", value: (f) => f.impressions },
      { label: "Kosten per 1.000 vertoningen", format: "currency", higherIsBetter: false, icon: "kosten", value: (f) => ratio(f.spend, f.impressions) * 1000 },
    ],
  },
  {
    name: "Klikken",
    question: "spreekt de advertentie aan",
    cards: [
      { label: "Linkklikken", format: "number", icon: "klikken", value: (f) => f.linkClicks },
      { label: "Linkklikratio (CTR)", format: "percent", icon: "ctr", value: (f) => ratio(f.linkClicks, f.impressions) * 100 },
      { label: "Kosten per linkklik", format: "currency", higherIsBetter: false, icon: "cpc", value: (f) => ratio(f.spend, f.linkClicks) },
    ],
  },
  {
    name: "Lead worden",
    question: "vult de bezoeker het formulier in",
    cards: [
      { label: "Leads", format: "number", icon: "conversies", value: (f) => f.leads },
      { label: "Conversieratio (lead per linkklik)", format: "percent", icon: "conversieratio", value: (f) => ratio(f.leads, f.linkClicks) * 100 },
      { label: "Kosten per lead", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (f) => ratio(f.spend, f.leads) },
    ],
  },
  {
    name: "Klant worden",
    question: "wat wordt er in HubSpot van de leads",
    cards: [
      { label: "Leads met afspraak", format: "percent", icon: "afspraak", value: (f) => ratio(f.journey.appointment, f.journey.leads) * 100 },
      { label: "Afspraak zonder belpoging vooraf", format: "number", icon: "afspraak", value: (f) => f.noCallFirst ?? NaN },
      { label: "Kosten per afspraak", format: "currency", higherIsBetter: false, icon: "kostenPerConversie", value: (f) => ratio(f.spend, f.journey.appointment) },
      { label: "Offerte verstuurd", format: "number", icon: "formulier", value: (f) => f.journey.quote },
    ],
  },
];

function fromMeta(m: MetaMetrics, journey: Funnel, noCallFirst: number | null): Figures {
  return { spend: m.spend, impressions: m.impressions, linkClicks: m.linkClicks, leads: m.leads, journey, noCallFirst };
}

function addUp(list: Figures[]): Figures {
  const journey = emptyFunnel();
  for (const f of list) for (const k of Object.keys(journey) as (keyof Funnel)[]) journey[k] += f.journey[k];
  return {
    spend: list.reduce((s, f) => s + f.spend, 0),
    impressions: list.reduce((s, f) => s + f.impressions, 0),
    linkClicks: list.reduce((s, f) => s + f.linkClicks, 0),
    leads: list.reduce((s, f) => s + f.leads, 0),
    journey,
    noCallFirst: list.some((f) => f.noCallFirst === null) ? null : list.reduce((s, f) => s + (f.noCallFirst ?? 0), 0),
  };
}

/** Meta per country, with the HubSpot journey of the Meta leads from that country. */
async function loadPeriod(start: Date, end: Date) {
  const [meta, contacts, statusLabels] = await Promise.all([
    track("meta", getMetaPerCountry(start, end)),
    track("hubspot", getFunnelContacts(toISO(start), toISO(end))),
    getPropertyOptions("hs_lead_status"),
  ]);
  const metaContacts = contacts.filter((c) => channelOf(c) === "meta");
  const byCountry = groupBy(metaContacts, countryOf);
  const noCallFirst = await track("hubspot", noCallFirstIds(metaContacts, statusLabels));

  const perCountry = Object.fromEntries(
    landen.map((l) => [
      l.code,
      fromMeta(meta[l.code], buildFunnel(byCountry[l.code] ?? [], statusLabels), countIn(byCountry[l.code] ?? [], noCallFirst)),
    ])
  ) as Record<LandCode, Figures>;

  // HubSpot leads from a country Meta does not split out (e.g. Austria) still count in the total
  const otherLeads = buildFunnel(byCountry.overig ?? [], statusLabels);
  const total = addUp([
    ...Object.values(perCountry),
    { spend: 0, impressions: 0, linkClicks: 0, leads: 0, journey: otherLeads, noCallFirst: countIn(byCountry.overig ?? [], noCallFirst) },
  ]);
  return { perCountry, total };
}

export default function MetaPage({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
  return (
    <PageSuspense fallback={<PageLoading {...LOADING.meta} progress={<SourceProgress sources={["meta", "hubspot"]} message="Gegevens ophalen uit Meta en HubSpot…" />} />}>
      <MetaContent searchParams={searchParams} />
    </PageSuspense>
  );
}

async function MetaContent({ searchParams }: { searchParams: Promise<PeriodParams & { ads?: string }> }) {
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

  // countries without spend and without leads are left out (usually "Onbekend")
  const countries = landen.filter((l) => now.perCountry[l.code].spend > 0 || now.perCountry[l.code].journey.leads > 0);
  const cols = countries.length >= 4 ? "xl:grid-cols-4" : countries.length === 3 ? "xl:grid-cols-3" : "xl:grid-cols-2";

  const SUMMARY: CardDef[] = [
    GROUPS[0].cards[0], // uitgaven
    GROUPS[2].cards[0], // leads
    GROUPS[2].cards[2], // kosten per lead
    GROUPS[3].cards[1], // kosten per afspraak
  ];

  return (
    <main className="dashboard-page">
      <PeriodCard period={{ start, end }} comparisons={comparisons} />

      {/* 1. the four numbers a CEO asks for */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SUMMARY.map((def) => card(def, t, tb, true))}
      </div>

      {/* 2. the whole journey in one row */}
      <SectionHeading title="Van vertoning tot offerte" subtitle="Alle landen samen. Tussen de stappen: hoeveel procent doorgaat">
        <FunnelRow
          size="default"
          steps={[
            step("Vertoningen", "impressies", (f) => f.impressions),
            step("Linkklikken", "klikken", (f) => f.linkClicks),
            step("Leads volgens Meta", "conversies", (f) => f.leads),
            step("Leads in HubSpot", "klant", (f) => f.journey.leads),
            step("Leads met afspraak", "afspraak", (f) => f.journey.appointment),
            step("Offerte verstuurd", "formulier", (f) => f.journey.quote),
          ]}
        />
        <div className="mt-3 flex flex-col gap-1">
          <Notice>
            &quot;Leads in HubSpot&quot; zijn contacten met als bron betaalde social. Wijkt dat veel af van wat Meta meldt,
            dan komen leads niet (of dubbel) in HubSpot aan; dat is het eerste lek om te dichten.
          </Notice>
          <Notice>
            Afspraken en offertes gaan over leads uit deze periode met hun status van nu. Recente leads hebben nog weinig tijd
            gehad om door te stromen.
          </Notice>
        </div>
      </SectionHeading>

      {/* 3. per step of the journey, the countries side by side */}
      {GROUPS.map((g) => (
        <section key={g.name}>
          <SectionHeading title={g.name} subtitle={g.question}>
            <div className={`grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 ${cols}`}>
              {countries.map((l) => (
                <ChannelColumn
                  key={l.code}
                  name={l.naam}
                  icon={l.code === "onbekend" ? undefined : <Flag code={l.code} />}
                  colour={l.code === "onbekend" ? "#6B7280" : undefined}
                >
                  {g.cards.map((def) => card(def, now.perCountry[l.code], before?.perCountry[l.code]))}
                </ChannelColumn>
              ))}
            </div>
          </SectionHeading>
        </section>
      ))}

      <TopAdsSection start={start} end={end} sort={parseAdSort(params.ads)} params={params} />

      <Notice className="mt-6">
        Land bij Meta is waar de advertentie werd getoond; land in HubSpot is wat de lead invulde. Die kunnen een enkele
        keer verschillen. Vacaturecampagnes tellen niet mee.
      </Notice>
    </main>
  );
}
