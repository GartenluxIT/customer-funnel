import { connection } from "next/server";
import { Suspense } from "react";
import { getAllLeads, getContactsPerLifecycleStage } from "@/lib/hubspot";
import { resolvePeriods, toISO, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard from "@/components/ui/KpiCard";
import Section from "@/components/ui/Section";
import BreakdownList, { type BreakdownRow } from "@/components/ui/BreakdownList";
import Flag from "@/components/ui/Flag";
import HubSpotIcon from "@/components/icons/HubSpotIcon";
import PageLoading from "@/components/ui/PageLoading";

const SOURCE_LABELS: Record<string, string> = {
  ORGANIC_SEARCH: "Organisch zoeken",
  PAID_SEARCH: "Betaald zoeken",
  PAID_SOCIAL: "Betaalde social",
  SOCIAL_MEDIA: "Organische social",
  EMAIL_MARKETING: "E-mailmarketing",
  REFERRALS: "Verwijzingen",
  DIRECT_TRAFFIC: "Direct verkeer",
  OFFLINE: "Offline",
  OTHER_CAMPAIGNS: "Overige campagnes",
  AI_REFERRALS: "AI-verwijzingen",
  onbekend: "Onbekend",
};

// HubSpot's "country" is vrije tekst: verschillende schrijfwijzen samenvoegen
const COUNTRY_CODES: Record<string, string> = {
  nl: "NL", netherlands: "NL", "the netherlands": "NL", nederland: "NL", niederlande: "NL",
  de: "DE", germany: "DE", deutschland: "DE", duitsland: "DE", allemagne: "DE",
  be: "BE", belgium: "BE", belgië: "BE", belgie: "BE", belgien: "BE", belgique: "BE",
};

const COUNTRY_NAMES: Record<string, string> = {
  NL: "Nederland",
  DE: "Duitsland",
  BE: "België",
  onbekend: "Onbekend",
};

type Lead = Awaited<ReturnType<typeof getAllLeads>>[number];
type StageResult = Awaited<ReturnType<typeof getContactsPerLifecycleStage>>;


function sourceKey(lead: Lead) {
  return lead.properties?.hs_analytics_source || "onbekend";
}

function countryKey(lead: Lead) {
  const raw = lead.properties?.country?.trim();
  if (!raw) return "onbekend";
  return COUNTRY_CODES[raw.toLowerCase()] ?? raw;
}

function countBy(leads: Lead[], keyOf: (lead: Lead) => string) {
  const counts: Record<string, number> = {};
  for (const lead of leads) {
    const key = keyOf(lead);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

function toRows(
  nu: Record<string, number>,
  vorig: Record<string, number> | null,
  label: (key: string) => string,
  icon?: (key: string) => React.ReactNode
): BreakdownRow[] {
  return Object.entries(nu)
    .sort(([, a], [, b]) => b - a)
    .map(([key, value]) => ({
      key,
      label: label(key),
      value,
      previous: vorig ? (vorig[key] ?? 0) : undefined,
      icon: icon?.(key),
    }));
}

function stageRows(nu: StageResult, vorig: StageResult | null): BreakdownRow[] {
  const rows: BreakdownRow[] = nu.stages.map((stage) => ({
    key: stage.value,
    label: stage.label,
    value: stage.total,
    previous: vorig ? (vorig.stages.find((s) => s.value === stage.value)?.total ?? 0) : undefined,
  }));

  if (nu.zonderFase > 0 || (vorig?.zonderFase ?? 0) > 0) {
    rows.push({
      key: "zonder-fase",
      label: "Zonder lifecycle stage",
      value: nu.zonderFase,
      previous: vorig?.zonderFase,
    });
  }

  return rows;
}

export default function HubspotPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  return (
    <Suspense fallback={<PageLoading message="Kosten en campagnes ophalen uit Hubspot…" cards={8} />}>
      <HubspotContent searchParams={searchParams} />
    </Suspense>
  );
}


async function HubspotContent({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  await connection();
  const { start, end, compare } = resolvePeriods(await searchParams);

  const [leads, leadsVorig, stages, stagesVorig] = await Promise.all([
    getAllLeads(toISO(start), toISO(end)),
    compare ? getAllLeads(toISO(compare.start), toISO(compare.end)) : null,
    getContactsPerLifecycleStage(toISO(start), toISO(end)),
    compare ? getContactsPerLifecycleStage(toISO(compare.start), toISO(compare.end)) : null,
  ]);

  const bronRows = toRows(
    countBy(leads, sourceKey),
    leadsVorig ? countBy(leadsVorig, sourceKey) : null,
    (key) => SOURCE_LABELS[key] ?? key
  );

  const landRows = toRows(
    countBy(leads, countryKey),
    leadsVorig ? countBy(leadsVorig, countryKey) : null,
    (key) => COUNTRY_NAMES[key] ?? key,
    (key) => <Flag code={key} />
  );

  const lifecycleRows = stageRows(stages, stagesVorig);
  const nieuweContacten = lifecycleRows.reduce((sum, r) => sum + r.value, 0);
  const nieuweContactenVorig = stagesVorig
    ? lifecycleRows.reduce((sum, r) => sum + (r.previous ?? 0), 0)
    : undefined;


  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8">
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PeriodCard period={{ start, end }} compare={compare} />
        <KpiCard
          label="Nieuwe contacten"
          value={nieuweContacten}
          previous={nieuweContactenVorig}
          format="number"
          icon={<HubSpotIcon />}
        />
      </div>

      <Section title="Leads per bron" icon={<HubSpotIcon />}>
        <BreakdownList rows={bronRows} />
      </Section>

      <Section title="Leads per land" icon={<HubSpotIcon />}>
        <BreakdownList rows={landRows} />
      </Section>

      <Section title="Nieuwe contacten per lifecycle stage" icon={<HubSpotIcon />}>
        <BreakdownList rows={lifecycleRows} color="#FF7A59" />
        <p className="mt-3 text-xs text-gray-500">
          Contacten aangemaakt in de gekozen periode, ingedeeld naar hun huidige fase.
        </p>
      </Section>

      <p className="mt-2 rounded-sm border border-dashed border-gray-500/30 px-5 py-4 text-xs text-gray-500">
        Advertentiekosten en -conversies uit HubSpot's Ads-tool zijn niet via de API beschikbaar.
        Kosten komen daarom rechtstreeks uit Meta en Google.
      </p>
    </main>
  );
}