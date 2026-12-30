import { cache } from "react";
import type { SourceKey, SourceState } from "@/components/loading/sources";

/**
 * Which data sources have answered during this page request, for the loading lines per source.
 *
 * A page wraps its calls to a source in `track("meta", getMetaPerCountry(...))`. The loading screen waits with
 * `waitForSource("meta")`. Both run in the same request, so they share one list (React `cache` = once per request).
 * Nothing is fetched twice: the loading screen only waits for the calls the page makes anyway.
 */

type Entry = {
  pending: number;
  started?: number;
  finished?: number;
  failed: boolean;
  settled: boolean;
  promise: Promise<void>;
  resolve: () => void;
};

const registry = cache(() => ({ entries: new Map<SourceKey, Entry>(), released: false }));

function entryOf(key: SourceKey): Entry {
  const { entries: map, released } = registry();
  let entry = map.get(key);
  if (!entry) {
    let resolve = () => { };
    const promise = new Promise<void>((r) => (resolve = r));
    entry = { pending: 0, failed: false, settled: false, promise, resolve };
    map.set(key, entry);
    if (released) settle(entry);
  }
  return entry;
}

function settle(entry: Entry) {
  if (entry.settled) return;
  entry.settled = true;
  entry.finished ??= Date.now();
  entry.resolve();
}

/** An answer that came back with an error inside instead of a thrown error (how Microsoft and ChatGPT report them). */
function containsError(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  if (Array.isArray(result)) return result.some((item) => item && typeof item === "object" && "fout" in item && item.fout);
  const r = result as { errors?: unknown; error?: unknown };
  return (Array.isArray(r.errors) && r.errors.length > 0) || Boolean(r.error);
}

/**
 * Marks a call to a source. The source counts as answered when all its calls that started together are back
 * (the period and its comparisons). Returns the same promise, so it can wrap any call.
 */
export function track<T>(key: SourceKey, call: Promise<T>): Promise<T> {
  const entry = entryOf(key);
  // a later call of the same source (a section further down the page) does not change the answered time any more
  if (entry.settled) return call;
  entry.started ??= Date.now();
  entry.pending++;
  call.then(
    (result) => {
      if (containsError(result)) entry.failed = true;
    },
    () => {
      entry.failed = true;
    }
  ).finally(() => {
    entry.pending--;
    if (entry.pending > 0) return;
    entry.finished = Date.now();
    // wait one turn: a call that follows straight after (the next step of the same page) keeps the source open
    setTimeout(() => entry.pending === 0 && settle(entry), 0);
  });
  return call;
}

/** For a page that stops early without asking a source anything (e.g. no Microsoft accounts set): the lines stop waiting. */
export function releaseSources() {
  const reg = registry();
  reg.released = true;
  for (const entry of reg.entries.values()) settle(entry);
}

const GIVE_UP_MS = 45_000;

/** Waits until the page has its answer from this source. After 45 seconds the line says so instead of waiting on. */
export async function waitForSource(key: SourceKey): Promise<{ state: SourceState; ms?: number }> {
  const entry = entryOf(key);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const gaveUp = await Promise.race([
    entry.promise.then(() => false),
    new Promise<boolean>((r) => (timer = setTimeout(() => r(true), GIVE_UP_MS))),
  ]);
  clearTimeout(timer);
  if (gaveUp) return { state: "failed" };
  const ms = entry.started && entry.finished ? entry.finished - entry.started : undefined;
  return { state: entry.failed ? "failed" : "done", ms };
}

/** The sources this page request has asked for so far, for the loading summary that stays after loading ("Laadtijden"). */
export function startedSources(): SourceKey[] {
  return [...registry().entries.entries()].filter(([, e]) => e.started !== undefined).map(([key]) => key);
}