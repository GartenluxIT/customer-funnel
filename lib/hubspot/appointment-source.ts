import { APPOINTMENT_DATE, classify, type Contact } from "@/lib/hubspot/hubspot-funnel";

/*
 * Who put the appointment in HubSpot? HubSpot keeps, per property, the history of every value with where it came from
 * (a form, a person in HubSpot, a workflow, an app…). The first time the appointment date was filled tells whether the
 * customer booked it (form, booking link) or sales did (by hand in HubSpot). No new fields needed.
 *
 * As a second sign, the lead status history: straight from "New" to "Appointment", without "Attempted to contact"
 * or "In contact" in between, also points at a customer who booked without being called first.
 */

const BATCH_URL = "https://api.hubapi.com/crm/v3/objects/contacts/batch/read";
/** HubSpot reads at most 50 contacts per request when the history of a property is asked for. */
const BATCH_SIZE = 50;
/** Requests at the same time, like the status history (lead-status-history.ts). */
const PARALLEL = 5;

type HistoryEntry = { value: string; timestamp: string; sourceType?: string; sourceId?: string; sourceLabel?: string };

export type AppointmentSource = {
  /** HubSpot's own name of where the first value came from, e.g. FORM, CRM_UI, AUTOMATION, INTEGRATION. */
  sourceType: string;
  /** The form, app or workflow it came from, as far as HubSpot tells. */
  sourceId?: string;
  sourceLabel?: string;
  /** When the appointment date was first filled (ms). */
  at: number;
  /** The lead status went straight from New to Appointment (or further). */
  directToAppointment: boolean;
  /** Before the appointment date was first filled, the status already showed a call attempt or contact (Attempted to contact, In contact…). */
  contactedBefore: boolean;
};

/** Per contact id; the first appointment value never changes, so it is kept in server memory once found. */
const known = new Map<string, AppointmentSource>();
/** Contacts being read right now: a second section asking for the same lead waits for that read instead of asking again. */
const reading = new Map<string, Promise<void>>();

const plain = (label: string) => label.toLowerCase().replace(/^whatsapp\s+/, "").trim();

function firstValue(history: HistoryEntry[]): HistoryEntry | null {
  const filled = history.filter((h) => h.value).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return filled[0] ?? null;
}

function straightToAppointment(history: HistoryEntry[], statusLabels: Record<string, string>): boolean {
  const steps = history
    .filter((h) => h.value && h.sourceType !== "IMPORT")
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
    .map((h) => plain(statusLabels[h.value] ?? h.value))
    .filter((label) => label !== "new");
  const first = steps[0];
  return first !== undefined && (classify(first)?.step ?? 0) >= 2;
}

/** Was there a call attempt or contact in the status history before the given moment? */
function contactBefore(history: HistoryEntry[], statusLabels: Record<string, string>, moment: number): boolean {
  return history.some((h) => {
    if (!h.value || h.sourceType === "IMPORT" || Date.parse(h.timestamp) >= moment) return false;
    // WhatsApp statuses come from the AI experiment, not from a call attempt by sales
    if (/^whatsapp\s+/i.test((statusLabels[h.value] ?? h.value).trim())) return false;
    const label = plain(statusLabels[h.value] ?? h.value);
    return label !== "new" && (classify(label)?.step ?? 0) < 2;
  });
}

async function readBatch(ids: string[], statusLabels: Record<string, string>) {
  const res = await fetch(BATCH_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      properties: [APPOINTMENT_DATE, "hs_lead_status"],
      propertiesWithHistory: [APPOINTMENT_DATE, "hs_lead_status"],
      inputs: ids.map((id) => ({ id })),
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HubSpot afspraakgeschiedenis ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  for (const r of data.results ?? []) {
    const first = firstValue(r.propertiesWithHistory?.[APPOINTMENT_DATE] ?? []);
    if (!first) continue;
    const statusHistory: HistoryEntry[] = r.propertiesWithHistory?.hs_lead_status ?? [];
    known.set(String(r.id), {
      sourceType: first.sourceType ?? "ONBEKEND",
      sourceId: first.sourceId || undefined,
      sourceLabel: first.sourceLabel || undefined,
      at: Date.parse(first.timestamp),
      directToAppointment: straightToAppointment(statusHistory, statusLabels),
      contactedBefore: contactBefore(statusHistory, statusLabels, Date.parse(first.timestamp)),
    });
  }
}

/** Where the appointment of each lead with an appointment date came from. Leads without an appointment are skipped. */
export async function getAppointmentSources(contacts: Contact[], statusLabels: Record<string, string>): Promise<Map<string, AppointmentSource>> {
  const withAppointment = contacts.filter((c) => c.properties[APPOINTMENT_DATE]);
  const busy = withAppointment.map((c) => reading.get(c.id)).filter((p): p is Promise<void> => p !== undefined);
  const toRead = withAppointment.filter((c) => !known.has(c.id) && !reading.has(c.id)).map((c) => c.id);

  const batches: string[][] = [];
  for (let i = 0; i < toRead.length; i += BATCH_SIZE) batches.push(toRead.slice(i, i + BATCH_SIZE));
  let next = 0;
  const slot = async () => {
    while (next < batches.length) await readBatch(batches[next++], statusLabels);
  };
  const ours = Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, slot)).then(() => undefined);
  for (const id of toRead) reading.set(id, ours);
  try {
    await Promise.all([ours, ...busy]);
  } finally {
    for (const id of toRead) reading.delete(id);
  }

  const result = new Map<string, AppointmentSource>();
  for (const c of withAppointment) {
    const source = known.get(c.id);
    if (source) result.set(c.id, source);
  }
  return result;
}

/** HubSpot's source names in plain Dutch, for the overview on Datakwaliteit. Unknown names are shown as they are. */
export const SOURCE_TYPE_LABELS: Record<string, string> = {
  FORM: "Formulier op de website",
  MEETINGS: "Boekingslink (HubSpot Meetings)",
  CRM_UI: "Met de hand in HubSpot",
  MOBILE_IOS: "HubSpot-app (iPhone)",
  MOBILE_ANDROID: "HubSpot-app (Android)",
  AUTOMATION: "Workflow in HubSpot",
  INTEGRATION: "Gekoppelde app",
  API: "Via de API (koppeling of script)",
  IMPORT: "Import",
  CALCULATED: "Berekend door HubSpot",
  SALES: "Sales-tools van HubSpot",
  CONVERSATIONS: "Gesprekken / chat",
};
