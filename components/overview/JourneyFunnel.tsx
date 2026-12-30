import { Suspense } from "react";
import type { JourneyFigures } from "@/lib/metrics/journey";
import { journeyFigures } from "@/lib/metrics/overview-preload";
import { contactViaWhatsapp } from "@/lib/metrics/whatsapp";
import { toISO, type ComparisonPeriod } from "@/lib/dates";
import { formatChange, formatNumber, formatShare } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import QueryLink from "@/components/navigation/QueryLink";
import { BADGE, BADGE_BAD, BADGE_GOOD, BADGE_NEUTRAL, CARD, CARD_UNAVAILABLE, TEXT_LABEL, TEXT_META } from "@/lib/styles";

/** The figures that are a step of their own (not the extra lines like "via WhatsApp"). */
type StepKey = "sessions" | "leads" | "contact" | "appointment" | "quote" | "won";

type Step =
  | {
    key: StepKey;
    label: string;
    source: string;
    href: string;
    /** The step the percentage is taken from; none for the first step and for leads (not every lead visits the website). */
    from?: StepKey;
    fromLabel?: string;
  }
  | { key: "showroom" | "order"; label: string; planned: string };

/** The customer journey from visit to order. Every step opens the page that explains it. */
const STEPS: Step[] = [
  { key: "sessions", label: "Websitebezoeken", source: "GA4", href: "/analytics" },
  { key: "leads", label: "Leads", source: "website + Meta-formulieren", href: "/hubspot" },
  { key: "contact", label: "In contact", source: "naar Sales", href: "/sales", from: "leads", fromLabel: "van de leads" },
  { key: "appointment", label: "Afspraak", source: "naar lead → afspraak", href: "#afspraken", from: "contact", fromLabel: "van in contact" },
  { key: "showroom", label: "Showroombezoek", planned: "Komt met Thinkwise" },
  { key: "quote", label: "Offerte verstuurd", source: "naar Sales", href: "/sales", from: "appointment", fromLabel: "van de afspraken" },
  { key: "won", label: "Offerte geaccepteerd", source: "naar HubSpot", href: "/hubspot", from: "quote", fromLabel: "van de offertes" },
  { key: "order", label: "Order", planned: "Komt met Thinkwise" },
];

export default function JourneyFunnel({ start, end, comparisons = [] }: { start: Date; end: Date; comparisons?: ComparisonPeriod[] }) {
  return (
    <section>
      <SectionHeading title="De klantreis" subtitle="Van bezoek tot offerte. Klik op een stap voor de details">
        <Suspense fallback={<Notice>Klantreis ophalen…</Notice>}>
          <Journey start={start} end={end} comparisons={comparisons} />
        </Suspense>
      </SectionHeading>
    </section>
  );
}

async function Journey({ start, end, comparisons }: { start: Date; end: Date; comparisons: ComparisonPeriod[] }) {
  const [current, viaWhatsapp, ...previous] = await Promise.all([
    journeyFigures(toISO(start), toISO(end)),
    contactViaWhatsapp(toISO(start), toISO(end)),
    ...comparisons.map((c) => journeyFigures(toISO(c.start), toISO(c.end))),
  ]);
  return <JourneyView current={{ ...current, contactViaWhatsapp: viaWhatsapp }} previous={previous} labels={comparisons.map((c) => c.label)} />;
}

/** The funnel itself, separate from loading so it can be shown with any figures. */
export function JourneyView({ current, previous, labels }: { current: JourneyFigures; previous: JourneyFigures[]; labels: string[] }) {
  const columns = STEPS.map(() => "minmax(0,1fr)").join(" auto ");
  return (
    <>
      <div
        className="grid grid-cols-2 items-stretch gap-2 md:grid-cols-4 xl:gap-3 xl:[grid-template-columns:var(--journey-cols)]"
        style={{ "--journey-cols": columns } as React.CSSProperties}
      >
        {STEPS.map((step, i) => (
          <JourneyStepWithArrow key={step.key} step={step} last={i === STEPS.length - 1} current={current} previous={previous} labels={labels} />
        ))}
      </div>
      <p className={`${TEXT_META} mt-3`}>
        Lead status van nu: een lead die al een offerte heeft, telt ook mee bij in contact en afspraak. Leads komen ook buiten de
        website binnen (Meta-formulieren), daarom staat er geen percentage tussen bezoek en lead.
      </p>
    </>
  );
}

function JourneyStepWithArrow(props: { step: Step; last: boolean; current: JourneyFigures; previous: JourneyFigures[]; labels: string[] }) {
  return (
    <>
      <JourneyStep {...props} />
      {!props.last && (
        <span className="hidden items-center text-gray-500 xl:flex" aria-hidden="true">
          <svg viewBox="0 0 20 20" className="h-4 w-4">
            <path d="M7 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </>
  );
}

function JourneyStep({ step, current, previous, labels }: { step: Step; current: JourneyFigures; previous: JourneyFigures[]; labels: string[] }) {
  if ("planned" in step) {
    return (
      <div className={`${CARD_UNAVAILABLE} flex flex-col gap-1 p-4`}>
        <span className={`${TEXT_LABEL} !text-gray-500`}>{step.label}</span>
        <span className="text-2xl font-semibold text-gray-500">–</span>
        <span className={TEXT_META}>{step.planned}</span>
      </div>
    );
  }

  const value = current[step.key];
  const share = step.from && value !== null && current[step.from] ? (value as number) / (current[step.from] as number) : null;

  return (
    <QueryLink
      href={step.href}
      className={`${CARD} group flex flex-col gap-1 p-4 transition-colors hover:border-[#E8B84A] focus-visible:border-[#E8B84A] focus-visible:outline-none`}
    >
      <span className={`${TEXT_LABEL} flex items-center justify-between gap-2`}>
        {step.label}
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-gray-500 transition-colors group-hover:text-[#E8B84A]" aria-hidden="true">
          <path d="M6 14L14 6M8 6h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="text-2xl font-semibold tracking-tight tabular-nums text-gray-900">{value === null ? "–" : formatNumber(value)}</span>
      <span className={TEXT_META}>{share !== null ? `${formatShare(share)} ${step.fromLabel}` : step.source}</span>
      {step.key === "contact" && current.contactViaWhatsapp != null && current.contactViaWhatsapp > 0 && (
        <span className={TEXT_META} title="Bereikt via GOAT, de AI op WhatsApp (status WhatsApp in contact), niet door sales.">
          <span className="font-semibold text-gray-900">{formatNumber(current.contactViaWhatsapp)}</span> via WhatsApp
        </span>
      )}
      {step.key === "appointment" && current.appointmentNoCallFirst !== null && current.appointment > 0 && (
        <span className={TEXT_META} title="Afspraak gepland terwijl de status nog op New stond: zonder belpoging of contact ervoor. Meestal zelf geboekt door de klant.">
          <span className="font-semibold text-gray-900">{formatNumber(current.appointmentNoCallFirst)}</span> zonder belpoging vooraf
        </span>
      )}
      {labels.map((label, i) => {
        const before = previous[i]?.[step.key];
        const short = label.replace(/^vs\.?\s+/i, "").replace(/^vergelijkingsperiode$/, "vergelijking");
        if (value === null || before === null || before === undefined || before === 0) return null;
        const change = (value - before) / before;
        const flat = Math.abs(change) < 0.005;
        return (
          <span key={label} className={`${TEXT_META} flex flex-wrap items-center gap-x-1`} title={`${short}: ${formatNumber(before)}`}>
            <span className={`${BADGE} whitespace-nowrap ${flat ? BADGE_NEUTRAL : change > 0 ? BADGE_GOOD : BADGE_BAD}`}>
              {flat ? "=" : `${change > 0 ? "▲" : "▼"} ${formatChange(change)}`}
            </span>
            {short}
          </span>
        );
      })}
    </QueryLink>
  );
}