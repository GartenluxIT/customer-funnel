import { toISO } from "@/lib/dates";
import { buildFunnel, getFunnelContacts, getPropertyOptions } from "@/lib/hubspot/hubspot-funnel";
import { GA_SITES, getAnalyticsPerCountry, type GaSite } from "@/lib/google/google-analytics";
import { countIn, noCallFirstIds } from "@/lib/metrics/appointment-split";

/**
 * The customer journey in numbers, for the funnel at the top of Overzicht:
 * website visits (GA4) → leads → in contact → appointment → quote sent → quote accepted (HubSpot, lead status of now).
 */
export type JourneyFigures = {
  /** Sessions on the websites that count in the total, from DE, NL, BE and unknown. Null when GA4 gave nothing. */
  sessions: number | null;
  leads: number;
  contact: number;
  appointment: number;
  /** Of the appointments: planned without a call attempt or contact first (see appointment-split.ts). Null when unknown. */
  appointmentNoCallFirst: number | null;
  /** Of "in contact": reached via WhatsApp (the AI experiment). Only filled for the chosen period, not the comparisons. */
  contactViaWhatsapp?: number | null;
  quote: number;
  won: number;
};

const sites = (Object.keys(GA_SITES) as GaSite[]).filter((s) => GA_SITES[s].propertyId && GA_SITES[s].inTotaal);

export async function getJourneyFigures(start: Date, end: Date): Promise<JourneyFigures> {
  const [contacts, statusLabels, perSite] = await Promise.all([
    getFunnelContacts(toISO(start), toISO(end)),
    getPropertyOptions("hs_lead_status"),
    Promise.all(sites.map((site) => getAnalyticsPerCountry(start, end, site))),
  ]);
  const f = buildFunnel(contacts, statusLabels);
  const noCallFirst = await noCallFirstIds(contacts, statusLabels);
  const sessions = perSite.reduce((sum, countries) => sum + Object.values(countries).reduce((s, c) => s + c.sessions, 0), 0);
  return {
    sessions: sessions > 0 ? sessions : null,
    leads: f.leads,
    contact: f.contact,
    appointment: f.appointment,
    appointmentNoCallFirst: countIn(contacts, noCallFirst),
    quote: f.quote,
    won: f.won,
  };
}
