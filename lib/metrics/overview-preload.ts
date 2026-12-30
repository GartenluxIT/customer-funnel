import { cache } from "react";
import { fromISO, toISO, type ComparisonPeriod } from "@/lib/dates";
import { getAppointmentFigures, getCohortWeeks, getSpeedToLead } from "@/lib/metrics/appointments";
import { getJourneyFigures } from "@/lib/metrics/journey";
import { track, waitForSource } from "@/lib/source-progress";
import { contactViaWhatsapp } from "@/lib/metrics/whatsapp";

/**
 * The figures of the Overzicht sections that load on their own (klantreis, lead → afspraak, per instroomweek,
 * snelheid van opvolgen), once per request. Keyed by date text: two Date objects of the same day are different keys
 * for React `cache`, two strings are the same.
 */
export const journeyFigures = cache((startISO: string, endISO: string) => getJourneyFigures(fromISO(startISO), fromISO(endISO)));
export const appointmentFigures = cache((startISO: string, endISO: string) => getAppointmentFigures(fromISO(startISO), fromISO(endISO)));
export const cohortWeeks = cache((untilISO: string) => getCohortWeeks(fromISO(untilISO)));
export const speedToLead = cache((untilISO: string) => getSpeedToLead(fromISO(untilISO)));

/**
 * Starts fetching those sections early, so they do not wait until the page is on screen.
 *
 * But only once HubSpot has answered the key figures: HubSpot's search allows a few requests a second for everything
 * together, so starting the sections at the same moment made the key figures (and with them the whole page) wait.
 * Each section is a line in the loading summary ("Laadtijden"), so it is visible what is still loading.
 * Nothing is awaited here: each section picks up the same running request when it renders.
 */
export function preloadOverview(start: Date, end: Date, comparisons: ComparisonPeriod[]) {
  const periods = [{ start, end }, ...comparisons];
  const afterHubspot = waitForSource("hubspot");
  const later = <T,>(fetch: () => Promise<T>) => afterHubspot.then(fetch);

  const started = [
    track(
      "journey",
      later(() =>
        Promise.all([...periods.map((p) => journeyFigures(toISO(p.start), toISO(p.end))), contactViaWhatsapp(toISO(start), toISO(end))])
      )
    ),
    track("appointments", later(() => Promise.all(periods.map((p) => appointmentFigures(toISO(p.start), toISO(p.end)))))),
    track("cohorts", later(() => cohortWeeks(toISO(end)))),
    track("speed", later(() => speedToLead(toISO(end)))),
  ];
  // an error is shown by the section itself; here it must not count as unhandled
  for (const p of started) p.catch(() => {});
}
