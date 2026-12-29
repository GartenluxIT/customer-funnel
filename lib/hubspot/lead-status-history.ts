import type { Contact } from "@/lib/hubspot/hubspot-funnel";

/*
 * When was a lead first followed up? HubSpot keeps the history of every lead status change.
 * The first follow-up is the first change to a status other than "New": Attempted to contact, In contact, Appointment…
 * This works without sales logging calls in HubSpot, as long as they update the lead status.
 */

const BATCH_URL = "https://api.hubapi.com/crm/v3/objects/contacts/batch/read";
/** HubSpot reads at most 50 contacts per request when the history of a property is asked for. */
const BATCH_SIZE = 50;
/** A few requests at the same time, well within HubSpot's limit of about 100 requests per 10 seconds. */
const PARALLEL = 4;
/** A lead without a follow-up yet is asked again after an hour; a found follow-up never changes. */
const RETRY_MS = 60 * 60_000;

type HistoryEntry = { value: string; timestamp: string; sourceType?: string };

/** Per contact id: the moment of the first follow-up (ms), or null with the moment it was checked. Kept in server memory. */
const known = new Map<string, { firstFollowUp: number } | { checkedAt: number }>();

const plain = (label: string) => label.toLowerCase().replace(/^whatsapp\s+/, "").trim();

function firstFollowUp(history: HistoryEntry[], statusLabels: Record<string, string>): number | null {
    const moments = history
        .filter((h) => h.value && h.sourceType !== "IMPORT")
        .filter((h) => plain(statusLabels[h.value] ?? h.value) !== "new")
        .map((h) => Date.parse(h.timestamp))
        .filter((t) => !isNaN(t));
    return moments.length ? Math.min(...moments) : null;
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
        const moment = firstFollowUp(r.propertiesWithHistory?.hs_lead_status ?? [], statusLabels);
        known.set(String(r.id), moment === null ? { checkedAt: now } : { firstFollowUp: moment });
    }
}

/**
 * The first follow-up per contact id (ms since 1970), or null when the lead is still on "New".
 * Throws when HubSpot cannot be read; the caller then falls back to the logged first engagement.
 */
export async function getFirstFollowUps(contacts: Contact[], statusLabels: Record<string, string>): Promise<Map<string, number | null>> {
    const now = Date.now();
    const toRead = contacts
        .map((c) => c.id)
        .filter((id) => {
            const k = known.get(id);
            return !k || ("checkedAt" in k && now - k.checkedAt > RETRY_MS);
        });

    const batches: string[][] = [];
    for (let i = 0; i < toRead.length; i += BATCH_SIZE) batches.push(toRead.slice(i, i + BATCH_SIZE));
    for (let i = 0; i < batches.length; i += PARALLEL) {
        await Promise.all(batches.slice(i, i + PARALLEL).map((ids) => readBatch(ids, statusLabels)));
    }

    return new Map(
        contacts.map((c) => {
            const k = known.get(c.id);
            return [c.id, k && "firstFollowUp" in k ? k.firstFollowUp : null];
        })
    );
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