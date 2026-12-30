import { Suspense } from "react";
import { getFunnelContacts, getPropertyOptions } from "@/lib/hubspot/hubspot-funnel";
import { getAppointmentSources, SOURCE_TYPE_LABELS } from "@/lib/hubspot/appointment-source";
import { toISO } from "@/lib/dates";
import { formatNumber, formatShare } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import { CARD, NOTE, TEXT_META } from "@/lib/styles";

/**
 * Where the appointments of the leads come from: the first time the appointment date was filled in HubSpot.
 * Made to find out which appointments customers book themselves (form, booking link) and which sales books.
 * Once that is clear, the dashboard can show "zelf gepland" apart from "via sales" per channel.
 */
export default function AppointmentSourcesSection({ start, end }: { start: Date; end: Date }) {
    return (
        <section>
            <SectionHeading
                title="Hoe komt de afspraak in HubSpot?"
                subtitle="Per lead met een afspraakdatum: waar die datum de eerste keer vandaan kwam. Zo zien we welke afspraken klanten zelf plannen"
            >
                <Suspense fallback={<Notice>Geschiedenis van de afspraken ophalen…</Notice>}>
                    <Sources start={start} end={end} />
                </Suspense>
            </SectionHeading>
        </section>
    );
}

/** An appointment filled in within this many minutes after the lead came in was chosen in the request itself. */
const SAME_MOMENT_MINUTES = 15;

type Row = { key: string; type: string; detail: string; count: number; direct: number };

async function Sources({ start, end }: { start: Date; end: Date }) {
    const [contacts, statusLabels] = await Promise.all([getFunnelContacts(toISO(start), toISO(end)), getPropertyOptions("hs_lead_status")]);
    let sources;
    try {
        sources = await getAppointmentSources(contacts, statusLabels);
    } catch (err) {
        return <Notice tone="warning">De geschiedenis van de afspraken kon niet worden gelezen: {(err as Error).message.slice(0, 200)}</Notice>;
    }

    const rows = new Map<string, Row>();
    for (const s of sources.values()) {
        // by hand: one row for everyone (the detail would only be a user number); otherwise the form, app or workflow
        const byHand = ["CRM_UI", "MOBILE_IOS", "MOBILE_ANDROID"].includes(s.sourceType);
        const detail = byHand ? "" : (s.sourceLabel ?? s.sourceId ?? "");
        const key = `${s.sourceType}|${detail}`;
        const row = rows.get(key) ?? { key, type: s.sourceType, detail, count: 0, direct: 0 };
        row.count++;
        if (s.directToAppointment) row.direct++;
        rows.set(key, row);
    }
    const list = [...rows.values()].sort((a, b) => b.count - a.count);
    const total = sources.size;
    const direct = list.reduce((sum, r) => sum + r.direct, 0);

    if (total === 0) return <Notice>Geen enkele lead uit deze periode heeft een afspraakdatum in HubSpot.</Notice>;

    // when the appointment was planned, compared with the moment the lead came in and with the lead status
    const created = new Map(contacts.map((c) => [c.id, Date.parse(c.properties.createdate ?? "")]));
    const moments = { withRequest: 0, laterNoContact: 0, afterContact: 0 };
    for (const [id, s] of sources) {
        const minutes = (s.at - (created.get(id) ?? NaN)) / 60_000;
        if (s.contactedBefore) moments.afterContact++;
        else if (minutes <= SAME_MOMENT_MINUTES) moments.withRequest++;
        else moments.laterNoContact++;
    }
    const momentRows = [
        { label: "Tegelijk met de aanvraag", hint: `binnen ${SAME_MOMENT_MINUTES} minuten nadat de lead binnenkwam: de klant koos zelf een datum`, count: moments.withRequest },
        { label: "Later, zonder belpoging of contact ervoor", hint: "bijvoorbeeld via een link in een mail, of sales plande zonder de status bij te werken", count: moments.laterNoContact },
        { label: "Na een belpoging of contact", hint: "de status stond al op Attempted to contact of In contact: ingepland via sales", count: moments.afterContact },
    ];

    return (
        <>
            <p className="mb-4 text-sm text-gray-900">
                <span className="font-semibold">{formatNumber(total)}</span> van de {formatNumber(contacts.length)} leads uit deze periode
                hebben een afspraakdatum. Bij <span className="font-semibold">{formatNumber(direct)}</span> daarvan ging de lead status direct
                van New naar Appointment, zonder Attempted to contact of In contact ertussen.
            </p>
            <div className={`mb-4 overflow-x-auto ${CARD}`}>
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className={`border-b border-white/10 ${TEXT_META}`}>
                            <th className="px-4 py-3 font-medium">Wanneer werd de afspraak ingepland</th>
                            <th className="px-4 py-3 text-right font-medium">Afspraken</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                        {momentRows.map((r) => (
                            <tr key={r.label} className="align-top">
                                <td className="px-4 py-3">
                                    <span className="block font-semibold text-gray-900">{r.label}</span>
                                    <span className={TEXT_META}>{r.hint}</span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                                    <span className="block font-semibold text-gray-900">{formatNumber(r.count)}</span>
                                    <span className={TEXT_META}>{formatShare(r.count / total)}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={`overflow-x-auto ${CARD}`}>
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className={`border-b border-white/10 ${TEXT_META}`}>
                            <th className="px-4 py-3 font-medium">Afspraakdatum eerst ingevuld via</th>
                            <th className="px-4 py-3 font-medium">Detail (formulier, app of workflow)</th>
                            <th className="px-4 py-3 text-right font-medium">Afspraken</th>
                            <th className="px-4 py-3 text-right font-medium">Direct New → Appointment</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                        {list.map((r) => (
                            <tr key={r.key} className="align-top">
                                <td className="px-4 py-3">
                                    <span className="block font-semibold text-gray-900">{SOURCE_TYPE_LABELS[r.type] ?? r.type}</span>
                                    <span className={TEXT_META}>{r.type}</span>
                                </td>
                                <td className="max-w-[20rem] truncate px-4 py-3 text-gray-900" title={r.detail}>
                                    {r.detail || <span className="text-gray-500">–</span>}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                                    <span className="block font-semibold text-gray-900">{formatNumber(r.count)}</span>
                                    <span className={TEXT_META}>{formatShare(r.count / total)}</span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                                    <span className="block font-semibold text-gray-900">{formatNumber(r.direct)}</span>
                                    <span className={TEXT_META}>{formatShare(r.direct / r.count)}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className={`${NOTE} mt-3`}>
                Telt leads die in deze periode binnenkwamen en nu een afspraakdatum hebben. “Formulier” of “Boekingslink” wijst op een klant
                die zelf plande; “Met de hand in HubSpot” op sales. Een workflow of gekoppelde app kan beide zijn: het detail zegt welke.
                “Direct New → Appointment” betekent dat er geen belpoging of contact vóór de afspraak in de status staat.
            </p>
        </>
    );
}