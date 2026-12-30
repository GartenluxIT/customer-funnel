import { Suspense } from "react";
import {
  APPOINTMENT_COUNTRIES,
  MATURE_DAYS,
  type AppointmentFigures,
  type CohortWeek,
  type Rate,
  type SpeedFigures,
} from "@/lib/metrics/appointments";
import type { ChannelKey } from "@/lib/hubspot/hubspot-funnel";
import { toISO, type ComparisonPeriod } from "@/lib/dates";
import { appointmentFigures, cohortWeeks, speedToLead } from "@/lib/metrics/overview-preload";
import { formatNumber, formatShare } from "@/lib/format";
import { GOOGLE_KLEUREN } from "@/components/icons/MetricIcon";
import SectionHeading from "@/components/ui/SectionHeading";
import ChannelColumn from "@/components/overview/ChannelColumn";
import Flag from "@/components/ui/Flag";
import QueryLink from "@/components/navigation/QueryLink";
import {
  BADGE,
  BADGE_BAD,
  BADGE_GOOD,
  BADGE_NEUTRAL,
  CARD,
  CARD_HIGHLIGHT,
  NOTE,
  TEXT_LABEL,
  TEXT_META,
  TEXT_VALUE,
  TEXT_VALUE_LARGE,
} from "@/lib/styles";

/** How the channels read here: HubSpot's original source. "Betaald zoeken" holds Google Ads and Microsoft (Bing) together. */
const CHANNELS: { key: ChannelKey; name: string; description: string; colour: string | readonly string[] }[] = [
  { key: "meta", name: "Meta", description: "betaalde social", colour: "#1877F2" },
  { key: "googleAds", name: "Betaald zoeken", description: "Google + Bing", colour: [GOOGLE_KLEUREN[3], "#0078D4"] },
  { key: "organic", name: "Organisch", description: "Google zoeken", colour: [GOOGLE_KLEUREN[2]] },
  { key: "other", name: "Overig", description: "direct, verwijzing", colour: "#94A3B8" },
];

/** Under this many leads a percentage says little: it is shown, but quieter. */
const FEW_LEADS = 10;

const percent = (r: Rate) => (r.rate === null ? "–" : formatShare(r.rate));
const ofLeads = (r: Rate) => `${formatNumber(r.appointments)} van ${formatNumber(r.leads)} ${r.leads === 1 ? "lead" : "leads"}`;

/**
 * Lead → showroom appointment, the key question of the dashboard: which share of the leads plans an appointment?
 * The rate per channel and per country for the period, and per intake week for the last 12 weeks.
 */
export default function AppointmentSection({
  start,
  end,
  comparisons = [],
}: {
  start: Date;
  end: Date;
  comparisons?: ComparisonPeriod[];
}) {
  return (
    // id: the "Afspraak" step of the customer journey links here; scroll-mt keeps the title below the sticky tab bar
    <section id="afspraken" className="scroll-mt-32">
      <SectionHeading
        title="Van lead naar showroomafspraak"
        subtitle="Hoeveel procent van de leads plant een afspraak, per kanaal, per land en per instroomweek"
      >
        <Suspense fallback={<RateGridLoading />}>
          <Rates start={start} end={end} comparisons={comparisons} />
        </Suspense>
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="min-w-0 xl:col-span-3">
            <Suspense fallback={<CohortChartLoading />}>
              <Cohorts end={end} />
            </Suspense>
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Suspense fallback={<SpeedChartLoading />}>
              <Speed end={end} />
            </Suspense>
          </div>
        </div>
      </SectionHeading>
    </section>
  );
}

/* ---------- the period: total, per channel, per country ---------- */

async function Rates({ start, end, comparisons }: { start: Date; end: Date; comparisons: ComparisonPeriod[] }) {
  const [current, ...previous] = await Promise.all([
    appointmentFigures(toISO(start), toISO(end)),
    ...comparisons.map((c) => appointmentFigures(toISO(c.start), toISO(c.end))),
  ]);
  return <RateGrid current={current} previous={previous} labels={comparisons.map((c) => c.label)} />;
}

/** The cards themselves, separate from loading so they can be shown with any figures. */
export function RateGrid({ current, previous, labels }: { current: AppointmentFigures; previous: AppointmentFigures[]; labels: string[] }) {
  const deltas = (pick: (f: AppointmentFigures) => Rate) =>
    labels.map((label, i) => ({ label, now: pick(current), before: pick(previous[i]) }));

  return (
    <>
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <ChannelColumn name="Alle leads" description="alle bronnen" colour="#E8B84A">
          <RateCard rate={current.total} countries={current.countries} deltas={deltas((f) => f.total)} highlight />
        </ChannelColumn>
        {CHANNELS.map((ch) => (
          <ChannelColumn key={ch.key} name={ch.name} description={ch.description} colour={ch.colour}>
            <RateCard
              rate={current.channels[ch.key]}
              countries={current.channels[ch.key].countries}
              deltas={deltas((f) => f.channels[ch.key])}
            />
          </ChannelColumn>
        ))}
      </div>
      <p className={`${NOTE} mt-4`}>
        Afspraak = lead status Appointment of verder (Quote sent, Quote accepted), zoals elders in het dashboard. Leads van de
        laatste twee weken hebben nog weinig tijd gehad: het percentage van een recente periode stijgt nog. &quot;Zonder belpoging
        vooraf&quot; = de afspraak werd gepland terwijl de status nog op New stond, meestal zelf geboekt door de klant; die leads
        hoeven niet gebeld te worden.
      </p>
    </>
  );
}

function RateCard({
  rate,
  countries,
  deltas,
  highlight = false,
}: {
  rate: Rate;
  countries: Record<string, Rate>;
  deltas: { label: string; now: Rate; before: Rate }[];
  highlight?: boolean;
}) {
  return (
    <div className={`${highlight ? CARD_HIGHLIGHT : CARD} flex flex-col gap-3 p-5`}>
      <span className={TEXT_LABEL}>Leads met afspraak</span>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col">
          <span className={`${highlight ? TEXT_VALUE_LARGE : TEXT_VALUE} ${rate.leads < FEW_LEADS ? "opacity-60" : ""}`}>{percent(rate)}</span>
          <span className={TEXT_META}>{ofLeads(rate)}</span>
          {rate.noCallFirst != null && rate.appointments > 0 && (
            <span className={TEXT_META} title="Afspraak gepland terwijl de status nog op New stond: zonder belpoging of contact ervoor. Meestal zelf geboekt door de klant.">
              waarvan {formatNumber(rate.noCallFirst)} zonder belpoging vooraf
            </span>
          )}
        </div>
        {deltas.length > 0 && (
          <div className="ml-auto flex flex-col items-end gap-1">
            {deltas.map((d) => (
              <PointChange key={d.label} {...d} />
            ))}
          </div>
        )}
      </div>
      <ul className="flex flex-col gap-1 border-t border-white/10 pt-3">
        {APPOINTMENT_COUNTRIES.map((code) => {
          const r = countries[code];
          if (!r || r.leads === 0) return null;
          return (
            <li key={code} className={`flex items-center gap-2 text-xs ${r.leads < FEW_LEADS ? "text-gray-500" : "text-gray-900"}`}>
              <span className="flex h-3 w-[18px] shrink-0 items-center">
                <Flag code={code} />
              </span>
              <span className="font-semibold tabular-nums">{percent(r)}</span>
              <span className="text-gray-500">{ofLeads(r)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Change in percentage points against a comparison period: "▲ 1,8 pt". */
function PointChange({ label, now, before }: { label: string; now: Rate; before: Rate }) {
  const short = label.replace(/^vs\.?\s+/i, "").replace(/^vergelijkingsperiode$/, "vergelijking");
  if (now.rate === null || before.rate === null) {
    return (
      <span className={TEXT_META}>
        {short} <span className={`${BADGE} ${BADGE_NEUTRAL}`}>–</span>
      </span>
    );
  }
  const points = (now.rate - before.rate) * 100;
  const flat = Math.abs(points) < 0.05;
  return (
    <span className={TEXT_META} title={`${short}: ${percent(before)} (${ofLeads(before)})`}>
      {short} {percent(before)}{" "}
      <span className={`${BADGE} ${flat ? BADGE_NEUTRAL : points > 0 ? BADGE_GOOD : BADGE_BAD}`}>
        {flat ? "=" : `${points > 0 ? "▲" : "▼"} ${formatNumber(Math.abs(points))} pt`}
      </span>
    </span>
  );
}

/* ---------- per intake week ---------- */

const shortDate = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });
const range = (w: CohortWeek) => `${shortDate.format(w.start).replace(".", "")} – ${shortDate.format(w.end).replace(".", "")}`;

async function Cohorts({ end }: { end: Date }) {
  return <CohortChart weeks={await cohortWeeks(toISO(end))} />;
}

export function CohortChart({ weeks }: { weeks: CohortWeek[] }) {
  const mature = weeks.filter((w) => w.mature && w.leads > 0);
  const matureLeads = mature.reduce((s, w) => s + w.leads, 0);
  const average = matureLeads ? mature.reduce((s, w) => s + w.appointments, 0) / matureLeads : null;
  const top = Math.max(0.05, ...weeks.map((w) => w.rate ?? 0), average ?? 0) * 1.15; // a little room above the highest bar

  return (
    <div className={`${CARD} h-full p-5`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Per instroomweek</h3>
          <p className={TEXT_META}>Van de leads die in die week binnenkwamen: hoeveel procent heeft nu een afspraak</p>
        </div>
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${TEXT_META}`}>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" aria-hidden="true" /> uitontwikkeld
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[var(--accent)]" style={HATCH} aria-hidden="true" /> nog in ontwikkeling
          </span>
          {average !== null && (
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-gray-500" aria-hidden="true" /> gemiddelde {formatShare(average)}
            </span>
          )}
        </div>
      </div>

      <div className="relative h-48" role="list" aria-label="Afspraakpercentage per instroomweek">
        {average !== null && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gray-500"
            style={{ bottom: `${(average / top) * 100}%` }}
            aria-hidden="true"
          />
        )}
        <div className="absolute inset-0 flex items-end gap-2">
          {weeks.map((w) => {
            const height = w.rate === null ? 0 : Math.max(2, (w.rate / top) * 100);
            const description = `Week ${w.week} (${range(w)}): ${ofLeads(w)} plande een afspraak${w.rate !== null ? ` (${formatShare(w.rate)})` : ""}${
              w.mature ? "" : ` · nog in ontwikkeling, ${w.age < 0 ? 0 : w.age} dagen geleden`
            }`;
            return (
              <div key={w.start.getTime()} role="listitem" title={description} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className={`text-[11px] tabular-nums ${w.mature ? "text-gray-900" : "text-gray-500"}`}>{w.rate === null ? "–" : formatShare(w.rate)}</span>
                <div
                  className={`w-full max-w-10 rounded-t ${w.mature ? "bg-[var(--accent)]" : "border border-b-0 border-[var(--accent)]"}`}
                  style={{ height: `${height}%`, ...(w.mature ? {} : HATCH) }}
                />
                <span className="sr-only">{description}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-2" aria-hidden="true">
        {weeks.map((w) => (
          <div key={w.start.getTime()} className="flex min-w-0 flex-1 flex-col items-center">
            <span className="text-[11px] text-gray-500">wk {w.week}</span>
            <span className="text-[11px] tabular-nums text-gray-500">{formatNumber(w.leads)}</span>
          </div>
        ))}
      </div>

      <p className={`${NOTE} mt-4`}>
        Onder elke week staat het aantal leads. Elke week wordt beoordeeld met de lead status van vandaag. Leads van minder dan{" "}
        {MATURE_DAYS} dagen geleden hebben nog geen tijd gehad om een afspraak te plannen: die percentages stijgen nog en tellen
        niet mee in het gemiddelde. Wordt een uitontwikkelde week lager dan het gemiddelde, dan is er echt iets veranderd.
      </p>
    </div>
  );
}

/** Diagonal lines in the accent colour: "not final yet". Works on screen and on paper, also in black and white. */
const HATCH: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(135deg, color-mix(in srgb, var(--accent) 55%, transparent) 0 2px, transparent 2px 6px)",
};

/* ---------- speed of the first contact ---------- */

async function Speed({ end }: { end: Date }) {
  return <SpeedChart speed={await speedToLead(toISO(end))} />;
}

/** "binnen 1 uur" and "na 3 dagen" read as they are; "1 – 3 dagen" becomes "na 1 – 3 dagen". */
const whenLabel = (label: string) => (/^(binnen|na)\b/.test(label) ? label : `na ${label}`);

const dayMonth = (d: Date) => shortDate.format(d).replace(".", "");

export function SpeedChart({ speed }: { speed: SpeedFigures }) {
  const rows = [...speed.buckets, speed.none];
  const top = Math.max(0.05, ...rows.map((b) => b.rate ?? 0));
  const reliable = speed.buckets.filter((b) => b.leads >= FEW_LEADS && b.rate !== null);
  const fastest = reliable[0];
  const slowest = reliable[reliable.length - 1];

  return (
    <div className={`${CARD} flex h-full flex-col p-5`}>
      <h3 className="text-sm font-semibold text-gray-900">Snelheid van opvolgen</h3>
      <p className={TEXT_META}>
        Leads van {dayMonth(speed.start)} – {dayMonth(speed.end)} ({formatNumber(speed.leads)}, alle uitontwikkeld): hoeveel procent
        plant een afspraak, naar hoe snel ze voor het eerst werden opgevolgd
      </p>

      {fastest && slowest && fastest !== slowest && (
        <p className="mt-4 text-sm text-gray-900">
          Opgevolgd <span className="font-semibold">{whenLabel(fastest.label)}</span>: {formatShare(fastest.rate!)} plant een afspraak.
          Opgevolgd <span className="font-semibold">{whenLabel(slowest.label)}</span>: {formatShare(slowest.rate!)}.
        </p>
      )}

      {speed.historyError && (
        <p className="mt-3 text-xs text-amber-500">
          De statusgeschiedenis kon niet worden gelezen; alleen vastgelegde gesprekken en e-mails tellen. ({speed.historyError.slice(0, 120)})
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-2.5">
        {rows.map((b) => {
          const quiet = b.key === "none" || b.leads < FEW_LEADS;
          return (
            <li
              key={b.key}
              className="grid grid-cols-[7.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-xs"
              title={`${b.label}: ${ofLeads(b)} plande een afspraak · ${formatShare(b.share)} van alle leads`}
            >
              <span className={quiet ? "text-gray-500" : "text-gray-900"}>{b.label}</span>
              <span className="flex flex-col gap-0.5">
                <span className="h-2.5 w-full rounded-sm bg-white/5">
                  <span
                    className={`block h-full rounded-sm ${quiet ? "bg-gray-500/60" : "bg-[var(--accent)]"}`}
                    style={{ width: `${b.rate === null ? 0 : Math.max(1, (b.rate / top) * 100)}%` }}
                  />
                </span>
                <span className="text-[11px] text-gray-500">
                  {formatNumber(b.leads)} leads · {formatShare(b.share)} van alle leads
                </span>
              </span>
              <span className={`text-right font-semibold tabular-nums ${quiet ? "text-gray-500" : "text-gray-900"}`}>{percent(b)}</span>
            </li>
          );
        })}
      </ul>

      <p className={`${NOTE} mt-auto pt-4`}>
        <span>
        Eerste opvolging = het eerste moment dat de lead status van New naar iets anders ging (Attempted to contact, In contact…), of
        een eerder vastgelegd gesprek of e-mail. Nog niet opgevolgd = de status staat nog op New. Leads die &apos;s nachts of in het
        weekend binnenkomen, worden vanzelf later opgevolgd.{" "}
        <QueryLink href="/sales" className="text-gray-900 underline decoration-white/30 underline-offset-2 hover:decoration-[#E8B84A]">
          Opvolging per verkoper op Sales
        </QueryLink>
        </span>
      </p>
    </div>
  );
}


/* ---------- while loading: the same cards, with placeholders where the figures come ---------- */
/* Same structure and heights as the real cards, so nothing jumps when the figures arrive. */

function Pulse({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <span className={`block animate-pulse rounded bg-white/10 ${className}`} style={style} aria-hidden="true" />;
}

function RateCardLoading({ highlight = false }: { highlight?: boolean }) {
  return (
    <div className={`${highlight ? CARD_HIGHLIGHT : CARD} flex flex-col gap-3 p-5`}>
      <span className={TEXT_LABEL}>Leads met afspraak</span>
      <div className="flex flex-col gap-1.5">
        <Pulse className={highlight ? "h-10 w-24" : "h-8 w-20"} />
        <Pulse className="h-3 w-28" />
        <Pulse className="h-3 w-36" />
      </div>
      <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
        <Pulse className="h-4 w-40" />
        <Pulse className="h-4 w-36" />
      </div>
    </div>
  );
}

export function RateGridLoading() {
  return (
    <div aria-busy="true" aria-label="Afspraken per kanaal ophalen">
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <ChannelColumn name="Alle leads" description="alle bronnen" colour="#E8B84A">
          <RateCardLoading highlight />
        </ChannelColumn>
        {CHANNELS.map((ch) => (
          <ChannelColumn key={ch.key} name={ch.name} description={ch.description} colour={ch.colour}>
            <RateCardLoading />
          </ChannelColumn>
        ))}
      </div>
      <Pulse className="mt-4 h-3 w-2/3" />
    </div>
  );
}

/** Bar heights of the placeholder chart: just a calm shape, no data. */
const LOADING_BARS = [30, 38, 52, 46, 64, 72, 50, 58, 68, 74, 44, 36];

export function CohortChartLoading() {
  return (
    <div className={`${CARD} h-full p-5`} aria-busy="true" aria-label="Afspraken per instroomweek ophalen">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-900">Per instroomweek</h3>
        <p className={TEXT_META}>Van de leads die in die week binnenkwamen: hoeveel procent heeft nu een afspraak</p>
      </div>
      <div className="flex h-48 items-end gap-2">
        {LOADING_BARS.map((h, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <Pulse className="w-full max-w-10 rounded-b-none" style={{ height: `${h}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {LOADING_BARS.map((_, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1 py-0.5">
            <Pulse className="h-2.5 w-7" />
            <Pulse className="h-2.5 w-5" />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-1.5">
        <Pulse className="h-3 w-full" />
        <Pulse className="h-3 w-5/6" />
      </div>
    </div>
  );
}

const SPEED_LABELS = ["binnen 1 uur", "1 – 4 uur", "4 – 24 uur", "1 – 3 dagen", "na 3 dagen", "nog niet opgevolgd"];

export function SpeedChartLoading() {
  return (
    <div className={`${CARD} flex h-full flex-col p-5`} aria-busy="true" aria-label="Snelheid van opvolgen ophalen">
      <h3 className="text-sm font-semibold text-gray-900">Snelheid van opvolgen</h3>
      <div className="mt-1 flex flex-col gap-1.5">
        <Pulse className="h-3 w-full" />
        <Pulse className="h-3 w-1/3" />
      </div>
      <Pulse className="mt-4 h-4 w-4/5" />
      <ul className="mt-4 flex flex-col gap-2.5">
        {SPEED_LABELS.map((label, i) => (
          <li key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-xs">
            <span className="text-gray-500">{label}</span>
            <span className="flex flex-col gap-0.5">
              <span className="h-2.5 w-full rounded-sm bg-white/5">
                <Pulse className="h-full rounded-sm" style={{ width: `${[30, 90, 80, 70, 30, 2][i]}%` }} />
              </span>
              <Pulse className="mt-1 h-3 w-36" />
            </span>
            <Pulse className="ml-auto h-3 w-9" />
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-1.5 pt-4">
        <Pulse className="h-3 w-full" />
        <Pulse className="h-3 w-full" />
        <Pulse className="h-3 w-full" />
        <Pulse className="h-3 w-1/3" />
      </div>
    </div>
  );
}
