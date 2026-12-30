import { classify, statusOf, type Contact } from "@/lib/hubspot/hubspot-funnel";
import { getAppointmentSources } from "@/lib/hubspot/appointment-source";

/*
 * Appointments without a call attempt first: leads whose appointment was planned while their lead status still said
 * "New", so without "Attempted to contact" or "In contact" before it. Usually the customer booked it, in the request or
 * via OnlineAfspraken; these leads did not need calling. Who exactly booked is not recorded (OnlineAfspraken does not
 * pass it on through Zapier), so the dashboard names what it can see: "zonder belpoging vooraf".
 *
 * Only leads that count as an appointment everywhere else (lead status Appointment or further) are looked at.
 * A lead with that status but without an appointment date in HubSpot counts as "not without a call attempt".
 */

/** The ids of the leads with an appointment that had no call attempt or contact before it. Null when HubSpot could not be read. */
export async function noCallFirstIds(contacts: Contact[], statusLabels: Record<string, string>): Promise<Set<string> | null> {
  const withAppointment = contacts.filter((c) => (classify(statusOf(c, statusLabels) ?? undefined)?.step ?? 0) >= 2);
  try {
    const sources = await getAppointmentSources(withAppointment, statusLabels);
    return new Set(withAppointment.filter((c) => sources.get(c.id)?.contactedBefore === false).map((c) => c.id));
  } catch {
    return null;
  }
}

/** How many of these contacts are in the set; null when the set is not known. */
export const countIn = (list: Contact[], ids: Set<string> | null) => (ids ? list.filter((c) => ids.has(c.id)).length : null);
