import { Suspense } from "react";
import { getFunnelContacts, getPropertyOptions } from "@/lib/hubspot/hubspot-funnel";
import { whatsappFigures } from "@/lib/metrics/whatsapp";
import { toISO } from "@/lib/dates";
import { formatNumber, formatShare } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import KpiCard from "@/components/ui/KpiCard";
import Notice from "@/components/ui/Notice";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";

/** WhatsApp's own colour: the experiment is a channel of its own here. */
const WHATSAPP = "#25D366";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={WHATSAPP} />;

/**
 * The WhatsApp experiment with AI, apart from sales: how many leads the AI picked up, how fast, how many it reached,
 * and whether those leads plan an appointment more often than the leads without WhatsApp.
 */
export default function WhatsappSection({ start, end }: { start: Date; end: Date }) {
  return (
    <section>
      <SectionHeading
        title="GOAT"
        subtitle="De AI die leads via WhatsApp opvolgt: leads met een WhatsApp-status, naast de leads die alleen door sales worden opgevolgd"
      >
        <Suspense fallback={<Notice>WhatsApp-statussen ophalen…</Notice>}>
          <Figures start={start} end={end} />
        </Suspense>
      </SectionHeading>
    </section>
  );
}

async function Figures({ start, end }: { start: Date; end: Date }) {
  const [contacts, statusLabels] = await Promise.all([getFunnelContacts(toISO(start), toISO(end)), getPropertyOptions("hs_lead_status")]);
  let f;
  try {
    f = await whatsappFigures(contacts, statusLabels);
  } catch (err) {
    return <Notice tone="warning">De statusgeschiedenis kon niet worden gelezen: {(err as Error).message.slice(0, 200)}</Notice>;
  }
  if (f.inTrack === 0) return <Notice>Geen enkele lead uit deze periode kreeg een WhatsApp-status.</Notice>;

  const rate = (part: number, whole: number) => (whole ? (part / whole) * 100 : NaN);
  const minutes = f.medianReplyMinutes === null ? NaN : Math.round(f.medianReplyMinutes * 10) / 10;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Leads in het WhatsApp-spoor"
          value={f.inTrack}
          format="number"
          icon={icon("klant")}
          note={`${formatShare(f.inTrack / f.leads)} van de ${formatNumber(f.leads)} leads`}
        />
        <KpiCard
          label="Mediane reactietijd AI (minuten)"
          value={minutes}
          format="number"
          higherIsBetter={false}
          icon={icon("tijd")}
          note={`${formatNumber(f.replied)} van de ${formatNumber(f.inTrack)} kregen een reactie na "WhatsApp new"`}
        />
        <KpiCard
          label="WhatsApp in contact bereikt"
          value={rate(f.inContact, f.inTrack)}
          format="percent"
          icon={icon("mail")}
          note={`${formatNumber(f.inContact)} van de ${formatNumber(f.inTrack)} leads`}
        />
        <KpiCard
          label="Afspraak, met WhatsApp"
          value={rate(f.appointments, f.inTrack)}
          format="percent"
          icon={icon("afspraak")}
          note={`${formatNumber(f.appointments)} van ${formatNumber(f.inTrack)} · zonder WhatsApp ${f.otherLeads ? formatShare(f.otherAppointments / f.otherLeads) : "–"
            } (${formatNumber(f.otherAppointments)} van ${formatNumber(f.otherLeads)})`}
        />
      </div>
      <p className="mt-3 text-xs text-gray-500">
        Een lead zit in het WhatsApp-spoor als hij ooit een WhatsApp-status had. Reactietijd = van binnenkomst tot de eerste stap van
        de AI na &quot;WhatsApp new&quot;. Afspraak = lead status Appointment of verder, zoals elders in het dashboard. De
        WhatsApp-statussen tellen niet mee als opvolging door sales (Sales-pagina, snelheid van opvolgen).
      </p>
    </>
  );
}