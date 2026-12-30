import { connection } from "next/server";
import { getLifecycleStages } from "@/lib/hubspot/hubspot";
import {
  APPOINTMENT_TYPE,
  SHOWROOM_PLAN,
  SOURCE_CHANNELS,
  buildFunnel,
  channelOf,
  countryOf,
  emptyFunnel,
  getAppointments,
  getFunnelContacts,
  getPropertyOptions,
  getStagesReached,
  groupBy,
  type ChannelKey,
  type Contact,
  type Funnel,
} from "@/lib/hubspot/hubspot-funnel";
import { getMetaPerCountry, landen } from "@/lib/meta/meta";
import { getGoogleAdsSpend } from "@/lib/google/google-ads";
import { getMicrosoftDaily } from "@/lib/microsoft/microsoft-ads";
import { medianHoursToFirstFollowUp } from "@/lib/hubspot/lead-status-history";
import WhatsappSection from "@/components/hubspot/WhatsappSection";
import { resolvePeriods, toISO, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard, { type Comparison } from "@/components/ui/KpiCard";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import BreakdownList, { type BreakdownRow } from "@/components/ui/BreakdownList";
import Notice from "@/components/ui/Notice";
import Flag from "@/components/ui/Flag";
import PageLoading from "@/components/ui/PageLoading";
import PageSuspense from "@/components/loading/PageSuspense";
import SourceProgress from "@/components/loading/SourceProgress";
import { track } from "@/lib/source-progress";
import { LOADING } from "@/components/ui/loadingLayouts";
import ChannelColumn from "@/components/overview/ChannelColumn";
import FunnelRow from "@/components/hubspot/FunnelRow";
import MetricIcon, { GOOGLE_KLEUREN, type MetricSoort } from "@/components/icons/MetricIcon";

const HUBSPOT = "#FF7A59";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={HUBSPOT} />;

/** Everything one column needs: its funnel and, for paid channels, what it cost. */
type Group = { funnel: Funnel; spend?: number };

type CardDef = {
  label: string;
  format: "number" | "percent" | "currency";
  higherIsBetter?: boolean;
  icon: MetricSoort;
  value: (g: Group) => number | undefined;
};

const pct = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0);

/** The same cards in every source column, so you compare down a column and across columns. */
const SOURCE_CARDS: CardDef[] = [
  { label: "Leads", format: "number", icon: "conversies", value: (g) => g.funnel.leads },
  { label: "Afspraak gemaakt", format: "percent", icon: "afspraak", value: (g) => pct(g.funnel.appointment, g.funnel.leads) },
  { label: "Offerte verstuurd", format: "percent", icon: "formulier", value: (g) => pct(g.funnel.quote, g.funnel.leads) },
  {
    label: "Kosten per afspraak",
    format: "currency",
    higherIsBetter: false,
    icon: "kostenPerConversie",
    value: (g) => (g.spend === undefined ? undefined : g.funnel.appointment ? g.spend / g.funnel.appointment : NaN),
  },
  {
    label: "Kosten per geaccepteerde offerte",
    format: "currency",
    higherIsBetter: false,
    icon: "kostenPerConversie",
    value: (g) => (g.spend === undefined ? undefined : g.funnel.won ? g.spend / g.funnel.won : NaN),
  },
];

const COUNTRY_CARDS: CardDef[] = SOURCE_CARDS.slice(0, 3);

const COUNTRIES = [
  { code: "DE", naam: "Duitsland" },
  { code: "NL", naam: "Nederland" },
  { code: "BE", naam: "België" },
  { code: "overig", naam: "Overige landen" },
  { code: "onbekend", naam: "Onbekend" },
];

const CHANNEL_COLOURS: Record<ChannelKey, string | readonly string[]> = {
  meta: "#1877F2",
  googleAds: GOOGLE_KLEUREN,
  organic: [GOOGLE_KLEUREN[2]],
  other: "#6B7280",
};

export default function HubspotPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <PageSuspense fallback={<PageLoading {...LOADING.hubspot} progress={<SourceProgress sources={["hubspot", "meta", "googleAds", "microsoft"]} message="Leads, afspraken en offertes ophalen uit HubSpot…" />} />}>
      <HubspotContent searchParams={searchParams} />
    </PageSuspense>
  );
}

/** All HubSpot data and ad spend for one period. */
async function loadPeriod(start: Date, end: Date, statusLabels: Record<string, string>) {
  const [s, e] = [toISO(start), toISO(end)];
  const [contacts, appointments, meta, googleAdsSpend, microsoft] = await Promise.all([
    track("hubspot", getFunnelContacts(s, e)),
    track("hubspot", getAppointments(s, e)),
    track("meta", getMetaPerCountry(start, end)),
    track("googleAds", getGoogleAdsSpend(start, end)),
    track("microsoft", getMicrosoftDaily(s, e)),
  ]);
  const metaSpend = landen.reduce((sum, land) => sum + meta[land.code].spend, 0);

  const byChannel = groupBy(contacts, channelOf);
  const channels = Object.fromEntries(
    SOURCE_CHANNELS.map((ch) => [
      ch.key,
      {
        funnel: buildFunnel(byChannel[ch.key] ?? [], statusLabels),
        // "betaald zoeken" in HubSpot holds Google Ads and Microsoft (Bing) leads, so both costs count
        spend: ch.key === "meta" ? metaSpend : ch.key === "googleAds" ? googleAdsSpend + microsoft.total.spend : undefined,
      },
    ])
  ) as Record<ChannelKey, Group>;

  const byCountry = groupBy(contacts, countryOf);
  const countries = Object.fromEntries(
    COUNTRIES.map((c) => [c.code, { funnel: buildFunnel(byCountry[c.code] ?? [], statusLabels) }])
  ) as Record<string, Group>;

  return { contacts, appointments, total: buildFunnel(contacts, statusLabels), channels, countries };
}

function countByLabel(contacts: Contact[], property: string, labels: Record<string, string>) {
  const counts: Record<string, number> = {};
  for (const c of contacts) {
    const v = c.properties[property];
    if (!v) continue;
    // without a label from HubSpot (a text field), make the internal value readable: "_innerhalb_der_nächsten_2_wochen" → "Innerhalb der nächsten 2 wochen"
    const raw = v.replace(/_/g, " ").trim();
    const name = labels[v] ?? raw.charAt(0).toUpperCase() + raw.slice(1);
    counts[name] = (counts[name] ?? 0) + 1;
  }
  return counts;
}

async function HubspotContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);
  const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

  const [statusLabels, typeLabels, showroomLabels, stages] = await Promise.all([
    getPropertyOptions("hs_lead_status"),
    getPropertyOptions(APPOINTMENT_TYPE),
    getPropertyOptions(SHOWROOM_PLAN),
    getLifecycleStages(),
  ]);

  const [now, before, stagesNow, stagesBefore] = await Promise.all([
    loadPeriod(start, end, statusLabels),
    compare ? loadPeriod(compare.start, compare.end, statusLabels) : null,
    track("hubspot", getStagesReached(toISO(start), toISO(end), stages)),
    compare ? track("hubspot", getStagesReached(toISO(compare.start), toISO(compare.end), stages)) : null,
  ]);

  /** Comparison for a card: same calculation on the comparison period. */
  const compared = (valueBefore: () => number | undefined): Comparison[] | undefined =>
    before ? comparisons.map((c) => ({ label: c.label, value: valueBefore() })) : undefined;

  const card = (def: CardDef, g: Group, gBefore: Group | undefined) => {
    const value = def.value(g);
    if (value === undefined) return null; // e.g. cost cards in a column without ad spend
    return (
      <KpiCard
        key={def.label}
        label={def.label}
        value={value}
        format={def.format}
        higherIsBetter={def.higherIsBetter ?? true}
        icon={icon(def.icon)}
        comparisons={compared(() => (gBefore ? def.value(gBefore) : undefined))}
      />
    );
  };

  const f = now.total;
  const fb = before?.total;
  const step = (label: string, kind: MetricSoort, pick: (x: Funnel) => number) => ({
    label,
    value: pick(f),
    icon: icon(kind),
    comparisons: fb ? comparisons.map((c) => ({ label: c.label, value: pick(fb) })) : undefined,
  });

  // appointments by date, by type; showroom plans of the new leads
  const typesNow = countByLabel(now.appointments, APPOINTMENT_TYPE, typeLabels);
  const typesBefore = before ? countByLabel(before.appointments, APPOINTMENT_TYPE, typeLabels) : null;
  const showroomNow = countByLabel(now.contacts, SHOWROOM_PLAN, showroomLabels);
  const showroomBefore = before ? countByLabel(before.contacts, SHOWROOM_PLAN, showroomLabels) : null;
  // the status history is the slowest HubSpot step: the HubSpot line stays open until it is in
  const firstContact = await track("hubspot", medianHoursToFirstFollowUp(now.contacts, statusLabels));

  const simpleCard = (label: string, value: number, previous: number | undefined, kind: MetricSoort, higherIsBetter = true) => (
    <KpiCard
      key={label}
      label={label}
      value={value}
      format="number"
      higherIsBetter={higherIsBetter}
      icon={icon(kind)}
      comparisons={before ? comparisons.map((c) => ({ label: c.label, value: previous ?? 0 })) : undefined}
    />
  );

  const stageRows: BreakdownRow[] = stagesNow.map((s) => ({
    key: s.value,
    label: s.label,
    value: s.total,
    previous: stagesBefore ? (stagesBefore.find((b) => b.value === s.value)?.total ?? 0) : undefined,
  }));

  const visibleCountries = COUNTRIES.filter((c) => now.countries[c.code].funnel.leads > 0);

  return (
    <main className="dashboard-page">
      <PeriodCard period={{ start, end }} comparisons={comparisons} />

      {/* 1. the journey */}
      <SectionHeading title="Van lead tot offerte" subtitle="Leads die in deze periode binnenkwamen, met hun lead status van nu">
        <FunnelRow
          steps={[
            step("Nieuwe leads", "conversies", (x) => x.leads),
            step("Contact gelegd", "bellen", (x) => x.contact),
            step("Afspraak", "afspraak", (x) => x.appointment),
            step("Offerte verstuurd", "formulier", (x) => x.quote),
            step("Offerte geaccepteerd", "klant", (x) => x.won),
          ]}
        />
        <div className="mt-3 flex flex-col gap-1">
          <Notice>
            Afgevallen (No result, Blocked): {f.lost} · Toekomstige interesse: {f.later}
            {f.noStatus > 0 && ` · Zonder lead status: ${f.noStatus}`}
          </Notice>
          <Notice>
            Recente leads hebben nog weinig tijd gehad om door te stromen. Bij een korte of net afgelopen periode vallen de
            percentages daardoor lager uit; kijk voor een eerlijk beeld naar een periode van een maand of langer.
          </Notice>
        </div>
      </SectionHeading>

      {/* 2. per source, the channel columns from the overview */}
      <SectionHeading title="Per bron" subtitle="Waar de leads vandaan komen en hoe ver ze komen (oorspronkelijke bron in HubSpot)">
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
          {SOURCE_CHANNELS.map((ch) => (
            <ChannelColumn key={ch.key} name={ch.name} description={ch.description} colour={CHANNEL_COLOURS[ch.key]}>
              {SOURCE_CARDS.map((def) => card(def, now.channels[ch.key], before?.channels[ch.key]))}
            </ChannelColumn>
          ))}
        </div>
        <Notice className="mt-4">
          Kosten komen rechtstreeks uit Meta, Google Ads en Microsoft Advertising. &quot;Betaald zoeken&quot; in HubSpot bevat
          leads van Google Ads én Microsoft (Bing), daarom tellen bij die kolom de kosten van beide.
        </Notice>
      </SectionHeading>

      {/* 3. appointments and follow-up */}
      <SectionHeading title="Afspraken & opvolging">
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
          <ChannelColumn name="Afspraken" description="op afspraakdatum in de periode">
            {simpleCard("Alle afspraken", now.appointments.length, before?.appointments.length, "afspraak")}
            {Object.entries(typesNow)
              .sort(([, a], [, b]) => b - a)
              .map(([type, n]) => simpleCard(type, n, typesBefore?.[type], "afspraak"))}
          </ChannelColumn>

          <ChannelColumn name="Showroombezoek gepland" description="intentie, geen bevestigd bezoek">
            {Object.keys(showroomNow).length === 0 ? (
              <Notice>Geen nieuwe leads met een gepland showroombezoek.</Notice>
            ) : (
              Object.entries(showroomNow)
                .sort(([, a], [, b]) => b - a)
                .map(([plan, n]) => simpleCard(plan, n, showroomBefore?.[plan], "winkel"))
            )}
          </ChannelColumn>

          <ChannelColumn name="Opvolging" description="hoe snel pakt sales het op">
            {simpleCard("Nog niet bereikt na 48 uur", f.waiting48h, fb?.waiting48h, "bellen", false)}
            {firstContact ? (
              <KpiCard
                label="Mediane tijd tot eerste opvolging (uren)"
                value={Math.round(firstContact.hours * 10) / 10}
                format="number"
                higherIsBetter={false}
                icon={icon("tijd")}
                note={`${firstContact.measured} van ${f.leads} leads zijn door sales opgevolgd (status niet meer New, of contact vastgelegd; WhatsApp telt niet mee)`}
              />
            ) : (
              <Notice>Nog geen van deze leads is opgevolgd: alle statussen staan nog op New.</Notice>
            )}
            {simpleCard("Afgevallen", f.lost, fb?.lost, "klant", false)}
          </ChannelColumn>
        </div>
      </SectionHeading>

      {/* 3b. the WhatsApp experiment with AI, apart from sales */}
      <WhatsappSection start={start} end={end} />

      {/* 4. per country */}
      <SectionHeading title="Per land" subtitle="Land volgens het contact in HubSpot">
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
          {visibleCountries.map((c) => (
            <ChannelColumn
              key={c.code}
              name={c.naam}
              icon={["DE", "NL", "BE"].includes(c.code) ? <Flag code={c.code} /> : undefined}
              colour="#6B7280"
            >
              {COUNTRY_CARDS.map((def) => card(def, now.countries[c.code], before?.countries[c.code] ?? { funnel: emptyFunnel() }))}
            </ChannelColumn>
          ))}
        </div>
      </SectionHeading>

      {/* 5. lifecycle stages, second layer */}
      <div className="mt-12">
        <Section title="Lifecycle stages bereikt in de periode">
          <BreakdownList rows={stageRows} emptyText="Geen contacten die in deze periode een fase bereikten." />
          <Notice className="mt-3">
            Telt hoeveel contacten in de periode een fase binnenkwamen, ook als ze eerder al contact waren.
          </Notice>
        </Section>
      </div>
    </main>
  );
}
