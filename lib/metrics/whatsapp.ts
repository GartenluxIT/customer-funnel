import { cache } from "react";
import { classify, getFunnelContacts, getPropertyOptions, statusOf, type Contact } from "@/lib/hubspot/hubspot-funnel";
import { getFollowUpDetails } from "@/lib/hubspot/lead-status-history";

/*
 * The WhatsApp experiment: an AI follows up leads via WhatsApp and sets the WhatsApp lead statuses
 * (WhatsApp new, WhatsApp attempted to contact, WhatsApp in contact). A lead is "in the WhatsApp track" when it ever had
 * one of those statuses. These figures compare that track with the leads sales follows up without WhatsApp.
 */

export type WhatsappFigures = {
  leads: number;
  /** Leads that ever had a WhatsApp status. */
  inTrack: number;
  /** Of those: the AI got further than "WhatsApp new". */
  replied: number;
  /** Median minutes from the lead coming in to the AI's first step after "WhatsApp new". */
  medianReplyMinutes: number | null;
  /** Of the track: reached "WhatsApp in contact". */
  inContact: number;
  /** Of the track: lead status now Appointment or further. */
  appointments: number;
  /** The other leads, for comparison. */
  otherLeads: number;
  otherAppointments: number;
};

const hasAppointment = (c: Contact, statusLabels: Record<string, string>) => (classify(statusOf(c, statusLabels) ?? undefined)?.step ?? 0) >= 2;

const median = (list: number[]) => {
  if (list.length === 0) return null;
  const s = [...list].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export async function whatsappFigures(contacts: Contact[], statusLabels: Record<string, string>): Promise<WhatsappFigures> {
  const details = await getFollowUpDetails(contacts, statusLabels);
  const f: WhatsappFigures = { leads: contacts.length, inTrack: 0, replied: 0, medianReplyMinutes: null, inContact: 0, appointments: 0, otherLeads: 0, otherAppointments: 0 };
  const replyMinutes: number[] = [];
  for (const c of contacts) {
    const w = details.get(c.id)?.whatsapp;
    const appointment = hasAppointment(c, statusLabels);
    if (!w) {
      f.otherLeads++;
      if (appointment) f.otherAppointments++;
      continue;
    }
    f.inTrack++;
    if (w.inContact) f.inContact++;
    if (appointment) f.appointments++;
    if (w.firstReply !== null) {
      f.replied++;
      const created = Date.parse(c.properties.createdate ?? "");
      if (!isNaN(created)) replyMinutes.push(Math.max(0, (w.firstReply - created) / 60_000));
    }
  }
  f.medianReplyMinutes = median(replyMinutes);
  return f;
}

/**
 * For the customer journey: of the leads now "in contact" or further, how many reached it via WhatsApp.
 * Once per request per period (keyed by date text). Null when the status history cannot be read.
 */
export const contactViaWhatsapp = cache(async (startISO: string, endISO: string): Promise<number | null> => {
  const [contacts, statusLabels] = await Promise.all([getFunnelContacts(startISO, endISO), getPropertyOptions("hs_lead_status")]);
  try {
    const details = await getFollowUpDetails(contacts, statusLabels);
    return contacts.filter((c) => (classify(statusOf(c, statusLabels) ?? undefined)?.step ?? 0) >= 1 && details.get(c.id)?.whatsapp?.inContact).length;
  } catch {
    return null;
  }
});
