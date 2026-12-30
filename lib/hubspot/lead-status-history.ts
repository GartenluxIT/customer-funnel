import type { Contact } from "@/lib/hubspot/hubspot-funnel";

/*
 * When was a lead first followed up? HubSpot keeps the history of every lead status change.
 * The first follow-up is the first change to a status other than "New": Attempted to contact, In contact, Appointment…
 * This works without sales logging calls in HubSpot, as long as they update the lead status.
 * The WhatsApp statuses are kept apart: they belong to the AI experiment and are not a follow-up by sales.
 */

const BATCH_URL = "https://api.hubapi.com/crm/v3/objects/contacts/batch/read";
/** HubSpot reads at most 50 contacts per request when the history of a property is asked for. */
const BATCH_SIZE = 50;
/**
 * Requests at the same time. Each slot takes the next batch as soon as it is free (instead of waiting for the slowest
 * of a round), which keeps us around 8 requests a second: within HubSpot's limit of about 100 per 10 seconds.
 */
const PARALLEL = 5;
/**
 * A lead without a follow-up yet is asked again later; a found follow-up never changes.
 * A lead of the last 7 days: after an hour (sales may pick it up any moment). Older and still on "New": after a day.
 */
const RETRY_RECENT_MS = 60 * 60_000;
const RETRY_OLD_MS = 24 * 60 * 60_000;
const RECENT_MS = 7 * 24 * 60 * 60_000;

type HistoryEntry = { value: string; timestamp: string; sourceType?: string };

/**
 * What the status history says about one lead.
 * - firstFollowUp: the first change to a regular status other than New (Attempted to contact, In contact, Appointment…).
 *   The WhatsApp statuses do not count: those are set by the AI in the WhatsApp experiment, not by sales.
 * - whatsapp: the WhatsApp track, if the lead ever had a WhatsApp status: when it started, when the AI first got
 *   further than "WhatsApp new" (its first reply), and whether it reached "WhatsApp in contact".
 */
export type FollowUpDetails = {
  firstFollowUp: number | null;
  whatsapp: { first: number; firstReply: number | null; inContact: boolean } | null;
};

/** Per contact id, kept in server memory, with the moment it was read. */
const known = new Map<string, FollowUpDetails & { checkedAt: number }>();

const isWhatsapp = (label: string) => /^whatsapp\s+/i.test(label.trim());
const plain = (label: string) => label.toLowerCase().replace(/^whatsapp\s+/, "").trim();

function detailsOf(history: HistoryEntry[], statusLabels: Record<string, string>): FollowUpDetails {
  const steps = history
    .filter((h) => h.value && h.sourceType !== "IMPORT")
    .map((h) => ({ label: statusLabels[h.value] ?? h.value, at: Date.parse(h.timestamp) }))
    .filter((h) => !isNaN(h.at))
    .sort((a, b) => a.at - b.at);

  const regular = steps.filter((h) => !isWhatsapp(h.label) && plain(h.label) !== "new");
  const whatsappSteps = steps.filter((h) => isWhatsapp(h.label));
  const replies = whatsappSteps.filter((h) => plain(h.label) !== "new");
  return {
    firstFollowUp: regular[0]?.at ?? null,
    whatsapp: whatsappSteps.length
      ? { first: whatsappSteps[0].at, firstReply: replies[0]?.at ?? null, inContact: whatsappSteps.some((h) => plain(h.label) === "in contact") }
      : null,
  };
}

async function readBatch(ids: string[], statusLabels: Record<string, string>) {
  const res = await fetch(BATCH_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ properties: ["hs_lead_status"], propertiesWithHistory: ["hs_lead_status"], inputs: ids.map((id) => ({ id })) }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HubSpot statusgeschiedenis ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const now = Date.now();
  for (const r of data.results ?? []) {
    known.set(String(r.id), { ...detailsOf(r.propertiesWithHistory?.hs_lead_status ?? [], statusLabels), checkedAt: now });
  }
}

/** Still something to learn about this lead: no follow-up by sales yet, or a WhatsApp track that has not reached contact. */
const unfinished = (k: FollowUpDetails) => k.firstFollowUp === null || (k.whatsapp !== null && !k.whatsapp.inContact);

/**
 * The status history of each lead (see FollowUpDetails). Leads read before are not asked again, unless there is still
 * something to learn; then after an hour (lead of the last 7 days) or a day (older).
 * Throws when HubSpot cannot be read.
 */
export async function getFollowUpDetails(contacts: Contact[], statusLabels: Record<string, string>): Promise<Map<string, FollowUpDetails>> {
  const now = Date.now();
  const toRead = contacts
    .filter((c) => {
      const k = known.get(c.id);
      if (!k) return true;
      if (!unfinished(k)) return false;
      const recent = now - Date.parse(c.properties.createdate ?? "") < RECENT_MS;
      return now - k.checkedAt > (recent ? RETRY_RECENT_MS : RETRY_OLD_MS);
    })
    .map((c) => c.id);

  const batches: string[][] = [];
  for (let i = 0; i < toRead.length; i += BATCH_SIZE) batches.push(toRead.slice(i, i + BATCH_SIZE));
  const started = Date.now();
  let next = 0;
  const slot = async () => {
    while (next < batches.length) await readBatch(batches[next++], statusLabels);
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, slot));
  if (process.env.NODE_ENV === "development" && batches.length > 0) {
    // in the terminal of `npm run dev`: the slowest HubSpot step, to see what a page waits for
    console.log(`[hubspot] statusgeschiedenis: ${contacts.length} leads, ${toRead.length} opgevraagd in ${batches.length} verzoeken, ${Date.now() - started} ms`);
  }

  return new Map(contacts.map((c) => [c.id, known.get(c.id) ?? { firstFollowUp: null, whatsapp: null }]));
}

/**
 * The first follow-up by sales per contact id (ms since 1970), or null when there is none yet.
 * WhatsApp statuses (the AI experiment) do not count. Throws when HubSpot cannot be read.
 */
export async function getFirstFollowUps(contacts: Contact[], statusLabels: Record<string, string>): Promise<Map<string, number | null>> {
  const details = await getFollowUpDetails(contacts, statusLabels);
  return new Map([...details].map(([id, d]) => [id, d.firstFollowUp]));
}

/**
 * Median hours from a lead coming in to its first follow-up (status change away from "New", or a logged call or
 * e-mail if that came first). Only leads that were followed up count; `measured` says how many that are.
 * Null when none of the leads has been followed up, or the history cannot be read and nothing was logged.
 */
export async function medianHoursToFirstFollowUp(
  contacts: Contact[],
  statusLabels: Record<string, string>
): Promise<{ hours: number; measured: number } | null> {
  let followUps = new Map<string, number | null>();
  try {
    followUps = await getFirstFollowUps(contacts, statusLabels);
  } catch {
    // history not readable: fall back to the logged first engagement only
  }
  const hours = contacts
    .map((c) => {
      const created = Date.parse(c.properties.createdate ?? "");
      const logged = Date.parse(c.properties.hs_sa_first_engagement_date ?? "");
      const status = followUps.get(c.id) ?? NaN;
      const first = Math.min(isNaN(logged) ? Infinity : logged, isNaN(status) ? Infinity : status);
      return Number.isFinite(first) && !isNaN(created) ? Math.max(0, (first - created) / 3_600_000) : NaN;
    })
    .filter((h) => !isNaN(h))
    .sort((a, b) => a - b);
  if (hours.length === 0) return null;
  const mid = Math.floor(hours.length / 2);
  return { hours: hours.length % 2 ? hours[mid] : (hours[mid - 1] + hours[mid]) / 2, measured: hours.length };
}
