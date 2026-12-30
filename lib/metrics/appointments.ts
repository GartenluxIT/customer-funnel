import { addDays, todayUTC, toISO } from "@/lib/dates";
import { getFirstFollowUps } from "@/lib/hubspot/lead-status-history";
import { countIn, noCallFirstIds } from "@/lib/metrics/appointment-split";
import {
  channelOf,
  classify,
  countryOf,
  FIRST_ENGAGEMENT,
  getFunnelContacts,
  getPropertyOptions,
  SOURCE_CHANNELS,
  statusOf,
  type ChannelKey,
  type Contact,
} from "@/lib/hubspot/hubspot-funnel";

/*
 * Lead → showroom appointment: the share of the leads that came in and planned an appointment.
 * "Appointment" means the same as everywhere else in the dashboard: the lead status is Appointment or further
 * (Quote sent, Quote accepted). A lead that dropped out after its appointment ("No result") does not count.
 */

export type Rate = {
  leads: number;
  appointments: number;
  rate: number | null;
  /** Of the appointments: planned without a call attempt or contact first (appointment-split.ts). Null when unknown. */
  noCallFirst?: number | null;
};

const rateOf = (leads: number, appointments: number): Rate => ({ leads, appointments, rate: leads ? appointments / leads : null });

function hasAppointment(c: Contact, statusLabels: Record<string, string>) {
  return (classify(statusOf(c, statusLabels) ?? undefined)?.step ?? 0) >= 2;
}

function rateOfContacts(list: Contact[], statusLabels: Record<string, string>, noCallFirst?: Set<string> | null): Rate {
  const rate = rateOf(list.length, list.filter((c) => hasAppointment(c, statusLabels)).length);
  return noCallFirst === undefined ? rate : { ...rate, noCallFirst: countIn(list, noCallFirst) };
}

/** Countries shown in the splits. Leads without a country (or another country) still count in the totals. */
export const APPOINTMENT_COUNTRIES = ["DE", "NL", "BE"] as const;

export type AppointmentFigures = {
  total: Rate;
  countries: Record<string, Rate>;
  channels: Record<ChannelKey, Rate & { countries: Record<string, Rate> }>;
};

/** The appointment rate of the leads created in a period: in total, per country and per channel (with its countries). */
export async function getAppointmentFigures(start: Date, end: Date): Promise<AppointmentFigures> {
  const [contacts, statusLabels] = await Promise.all([
    getFunnelContacts(toISO(start), toISO(end)),
    getPropertyOptions("hs_lead_status"),
  ]);
  const noCallFirst = await noCallFirstIds(contacts, statusLabels);
  const perCountry = (list: Contact[]) =>
    Object.fromEntries(
      APPOINTMENT_COUNTRIES.map((code) => [code, rateOfContacts(list.filter((c) => countryOf(c) === code), statusLabels)])
    );
  const channels = Object.fromEntries(
    SOURCE_CHANNELS.map((ch) => {
      const list = contacts.filter((c) => channelOf(c) === ch.key);
      return [ch.key, { ...rateOfContacts(list, statusLabels, noCallFirst), countries: perCountry(list) }];
    })
  ) as AppointmentFigures["channels"];
  return { total: rateOfContacts(contacts, statusLabels, noCallFirst), countries: perCountry(contacts), channels };
}

/* ---------- per intake week ---------- */

export type CohortWeek = {
  start: Date; // Monday
  end: Date; // Sunday (or today for the running week)
  week: number; // ISO week number
  leads: number;
  appointments: number;
  rate: number | null;
  /** Days since the end of the week. Under MATURE_DAYS the leads have not had time to plan an appointment yet. */
  age: number;
  mature: boolean;
};

/** After this many days most appointments of a week's leads have been planned: younger weeks are shown as "still developing". */
export const MATURE_DAYS = 14;

const mondayOf = (d: Date) => addDays(d, -((d.getUTCDay() + 6) % 7));

function isoWeek(d: Date) {
  const thursday = addDays(d, 3 - ((d.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  return 1 + Math.round((thursday.getTime() - mondayOf(firstThursday).getTime()) / (7 * 86_400_000));
}

/** The day a lead came in, in Dutch time (a lead at 00:30 on a Monday belongs to that Monday, not to the Sunday before). */
/*
 * "Per instroomweek" and "Snelheid van opvolgen" look at almost the same 14 weeks of leads, for every period you pick.
 * Fetching those in one long search took 8 to 9 seconds: HubSpot gives 200 leads per page, and each page waited for the
 * one before it. Now the weeks are fetched in blocks of 4 weeks on a fixed calendar grid:
 * - the blocks run at the same time (HubSpot's pace of a few searches a second is kept by searchContacts);
 * - a block is kept for a while, so the next month you pick only fetches the block(s) that are new.
 * Each section then takes its own days from the blocks.
 */
const BLOCK_DAYS = 28;
/** Monday 1 January 2024: the start of the grid, so a block always covers the same days. */
const GRID_START = Date.UTC(2024, 0, 1);
/** A block with today in it is fetched again after 5 minutes, older blocks after 15 (lead statuses still change). */
const KEEP_CURRENT_MS = 5 * 60_000;
const KEEP_OLDER_MS = 15 * 60_000;
const blocks = new Map<number, { at: number; current: boolean; leads: Promise<Contact[]> }>();

function block(start: number, today: Date): Promise<Contact[]> {
  const end = start + (BLOCK_DAYS - 1) * 86_400_000;
  const current = end >= today.getTime();
  const kept = blocks.get(start);
  if (kept && Date.now() - kept.at < (kept.current ? KEEP_CURRENT_MS : KEEP_OLDER_MS)) return kept.leads;
  const leads = getFunnelContacts(toISO(new Date(start)), toISO(new Date(Math.min(end, today.getTime()))));
  blocks.set(start, { at: Date.now(), current, leads });
  leads.catch(() => blocks.delete(start)); // a failed block is asked again next time
  return leads;
}

async function leadsBetween(from: Date, to: Date, today: Date): Promise<Contact[]> {
  const first = GRID_START + Math.floor((from.getTime() - GRID_START) / (BLOCK_DAYS * 86_400_000)) * BLOCK_DAYS * 86_400_000;
  const starts: number[] = [];
  for (let s = first; s <= to.getTime(); s += BLOCK_DAYS * 86_400_000) starts.push(s);
  const all = (await Promise.all(starts.map((s) => block(s, today)))).flat();
  const lo = from.getTime();
  const hi = addDays(to, 1).getTime(); // whole days in UTC, like the HubSpot filter
  return all.filter((c) => {
    const t = Date.parse(c.properties.createdate ?? "");
    return t >= lo && t < hi;
  });
}

const amsterdamDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" });

/**
 * The appointment rate of the leads per intake week (Monday–Sunday), for `weeks` weeks up to the week of `until`.
 * Every lead is judged with its lead status of today, so older weeks have had more time: `age` and `mature` say how much.
 */
export async function getCohortWeeks(until: Date, weeks = 12, today = todayUTC()): Promise<CohortWeek[]> {
  const last = until > today ? today : until;
  const firstMonday = addDays(mondayOf(last), -7 * (weeks - 1));
  const [contacts, statusLabels] = await Promise.all([
    leadsBetween(firstMonday, last, today),
    getPropertyOptions("hs_lead_status"),
  ]);

  const byWeek = new Map<string, Contact[]>();
  for (const c of contacts) {
    const created = c.properties.createdate ? new Date(c.properties.createdate) : null;
    if (!created || isNaN(created.getTime())) continue;
    const day = new Date(`${amsterdamDay.format(created)}T00:00:00Z`);
    const key = toISO(mondayOf(day));
    byWeek.set(key, [...(byWeek.get(key) ?? []), c]);
  }

  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(firstMonday, 7 * i);
    const sunday = addDays(start, 6);
    const end = sunday > last ? last : sunday;
    const age = Math.round((today.getTime() - end.getTime()) / 86_400_000);
    const r = rateOfContacts(byWeek.get(toISO(start)) ?? [], statusLabels);
    return { start, end, week: isoWeek(start), ...r, age, mature: age >= MATURE_DAYS };
  });
}

/* ---------- speed of the first contact ---------- */

export type SpeedBucket = { key: string; label: string; leads: number; appointments: number; rate: number | null; share: number };

/** Time from the lead coming in to its first follow-up. */
const SPEED_BUCKETS: { key: string; label: string; maxHours: number }[] = [
  { key: "1h", label: "binnen 1 uur", maxHours: 1 },
  { key: "4h", label: "1 – 4 uur", maxHours: 4 },
  { key: "24h", label: "4 – 24 uur", maxHours: 24 },
  { key: "3d", label: "1 – 3 dagen", maxHours: 72 },
  { key: "later", label: "na 3 dagen", maxHours: Infinity },
];

export type SpeedFigures = {
  start: Date;
  end: Date;
  buckets: SpeedBucket[];
  none: SpeedBucket;
  leads: number;
  /** Set when the lead status history could not be read: then only logged calls and e-mails count. */
  historyError?: string;
};

/**
 * Appointment rate by how fast a lead was first followed up: the first change of its lead status away from "New",
 * or an earlier call, e-mail or meeting logged in HubSpot (hs_sa_first_engagement_date), whichever came first. Measured over 12 weeks of leads that had time to plan
 * an appointment (up to MATURE_DAYS before `until`), so a short period on the page still gives reliable numbers.
 */
export async function getSpeedToLead(until: Date, today = todayUTC()): Promise<SpeedFigures> {
  const end = addDays(until > today ? today : until, -MATURE_DAYS);
  const start = addDays(end, -83);
  const [contacts, statusLabels] = await Promise.all([
    leadsBetween(start, end, today),
    getPropertyOptions("hs_lead_status"),
  ]);

  let followUps = new Map<string, number | null>();
  let historyError: string | undefined;
  try {
    followUps = await getFirstFollowUps(contacts, statusLabels);
  } catch (err) {
    historyError = (err as Error).message;
  }

  const groups = new Map<string, Contact[]>();
  for (const c of contacts) {
    const created = Date.parse(c.properties.createdate ?? "");
    const engagement = Date.parse(c.properties[FIRST_ENGAGEMENT] ?? "");
    const fromStatus = followUps.get(c.id) ?? NaN;
    const first = Math.min(isNaN(engagement) ? Infinity : engagement, isNaN(fromStatus) ? Infinity : fromStatus);
    let key = "none";
    if (!isNaN(created) && Number.isFinite(first)) {
      const hours = Math.max(0, (first - created) / 3_600_000);
      key = SPEED_BUCKETS.find((b) => hours < b.maxHours)!.key;
    }
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const bucket = (key: string, label: string): SpeedBucket => {
    const r = rateOfContacts(groups.get(key) ?? [], statusLabels);
    return { key, label, ...r, share: contacts.length ? r.leads / contacts.length : 0 };
  };
  return {
    start,
    end,
    buckets: SPEED_BUCKETS.map((b) => bucket(b.key, b.label)),
    none: bucket("none", "nog niet opgevolgd"),
    leads: contacts.length,
    historyError,
  };
}
