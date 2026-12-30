import { APPOINTMENT_DATE, FIRST_ENGAGEMENT, classify, statusOf, type Contact } from "@/lib/hubspot/hubspot-funnel";

/**
 * The sales side of the journey, only from fields HubSpot already has:
 * owner, lead status (and its history), created date, first sales engagement, appointment date.
 *
 * "First follow-up" = the first moment the lead status went from New to something else (Attempted to contact,
 * In contact, …), or an earlier logged call, mail or meeting. The same as "Snelheid van opvolgen" on the Overzicht.
 * Only the logged activity is not enough: calls by phone or WhatsApp outside HubSpot are not logged.
 * Show rate and reasons for dropping out are not recorded as such, so they are estimated from the lead status.
 */
export type SalesStats = {
    leads: number;
    /** Leads that have been followed up (status changed from New, or an activity logged). */
    followedUp: number;
    medianHours: number | null;
    within1h: number;
    within24h: number;
    /** Still New / Attempted to contact more than 48 hours after they came in. */
    waiting48h: number;

    appointments: number;
    /** Of the leads with an appointment: how many got a quote afterwards (lead status Quote sent / accepted). */
    appointmentToQuote: number;
    /** Status still "Appointment" while the appointment date is more than 14 days ago: outcome unknown, maybe a no-show. */
    stalledAppointments: number;

    // why leads drop out, estimated from the lead status
    noContactNoResult: number;
    noResultAfterContact: number;
    later: number;
    blocked: number;
};

const HOUR = 3_600_000;
const median = (list: number[]) => {
    if (list.length === 0) return null;
    const s = [...list].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export function salesStats(
    contacts: Contact[],
    statusLabels: Record<string, string>,
    /** First follow-up per lead from the status history (getFirstFollowUps); empty when it could not be read. */
    followUps: Map<string, number | null> = new Map(),
    now = Date.now()
): SalesStats {
    const hours: number[] = [];
    const st: SalesStats = {
        leads: contacts.length,
        followedUp: 0,
        medianHours: null,
        within1h: 0,
        within24h: 0,
        waiting48h: 0,
        appointments: 0,
        appointmentToQuote: 0,
        stalledAppointments: 0,
        noContactNoResult: 0,
        noResultAfterContact: 0,
        later: 0,
        blocked: 0,
    };

    for (const c of contacts) {
        const created = Date.parse(c.properties.createdate ?? "");
        const engaged = Date.parse(c.properties[FIRST_ENGAGEMENT] ?? "");
        const fromStatus = followUps.get(c.id) ?? NaN;
        const first = Math.min(Number.isFinite(engaged) ? engaged : Infinity, Number.isFinite(fromStatus) ? fromStatus : Infinity);
        const followedUp = Number.isFinite(first);
        if (followedUp) {
            st.followedUp++;
            const h = (first - created) / HOUR;
            if (h >= 0) {
                hours.push(h);
                if (h <= 1) st.within1h++;
                if (h <= 24) st.within24h++;
            }
        }

        const status = statusOf(c, statusLabels);
        const outcome = classify(status ?? undefined);
        if (status && ["new", "attempted to contact", "tried to contact"].includes(status) && now - created > 48 * HOUR) {
            st.waiting48h++;
        }

        if (outcome && outcome.step >= 2) {
            st.appointments++;
            if (outcome.step >= 3) st.appointmentToQuote++;
            const appointment = Date.parse(c.properties[APPOINTMENT_DATE] ?? "");
            if (status === "appointment" && Number.isFinite(appointment) && now - appointment > 14 * 24 * HOUR) {
                st.stalledAppointments++;
            }
        }

        if (status === "no result") (followedUp ? st.noResultAfterContact++ : st.noContactNoResult++);
        if (status === "future interest") st.later++;
        if (status === "blocked") st.blocked++;
    }

    st.medianHours = median(hours);
    return st;
}