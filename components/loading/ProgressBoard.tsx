import { SOURCES, type SourceKey, type SourceState } from "@/components/loading/sources";
import { TEXT_META } from "@/lib/styles";

/**
 * The block around the lines: the message, "x van y bronnen binnen · z%" and one gold bar for all sources together.
 *
 * Works without JavaScript on purpose: on a first visit the loading screen is plain HTML from the server until the page
 * is there, and React does not bring it to life in between. So the counting is done in CSS: every finished line carries
 * `data-fin`, and `:has()` counts them (`li[data-fin] ~ li[data-fin]` = at least two finished). The number is shown with a
 * CSS counter, the bar width with the same value.
 */
export default function ProgressBoard({ total, message, children }: { total: number; message: string; children: React.ReactNode }) {
  const counting = Array.from({ length: total }, (_, i) => {
    const done = i + 1;
    const finished = Array.from({ length: done }, () => "li[data-fin]").join(" ~ ");
    return `.source-progress[data-total="${total}"]:has(${finished}) { --done: ${done}; --share: ${Math.round((done / total) * 100)}; }`;
  }).join("\n");

  return (
    <>
      <style href="source-progress" precedence="default">{`
        .source-progress { --done: 0; --share: 0; counter-reset: source-done var(--done) source-share var(--share);
          opacity: 0; animation: source-show 0.3s ease-out 0.3s forwards; }
        .source-done::before { content: counter(source-done); }
        .source-share::before { content: counter(source-share); }
        .source-bar { width: calc(var(--share) * 1%); }
        @keyframes source-show { to { opacity: 1; } }
        @keyframes source-run { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
        .source-run { animation: source-run 1.3s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .source-progress { animation: none; opacity: 1; }
          .source-run { animation: none; width: 100%; opacity: 0.4; }
        }
      `}</style>
      <style href={`source-progress-${total}`} precedence="default">{counting}</style>

      {/* a quick load stays invisible (fades in after 0.3 s); its space is kept, so nothing jumps */}
      <div className="source-progress flex flex-col" data-total={total}>
        {/* the summary comes after the lines in the HTML (a CSS counter only counts what comes before it), and is shown on top */}
        <ul className="order-3 mt-3 grid gap-x-6 gap-y-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          {children}
        </ul>
        <div className={`order-1 flex items-baseline justify-between gap-4 text-sm ${TEXT_META}`}>
          <span>{message}</span>
          <span className="font-medium tabular-nums text-gray-900">
            <span className="source-done" /> van {total} {total === 1 ? "bron" : "bronnen"} binnen · <span className="source-share" />%
          </span>
        </div>
        <div className="order-2 mt-2 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="source-bar h-full rounded-full bg-[var(--accent)] transition-[width] duration-500" />
        </div>
      </div>
    </>
  );
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

/** One source: its name, its state on the right, and a line in its own colour (moving while loading, full when in). */
export function SourceRow({ source, state, ms }: { source: SourceKey; state: SourceState; ms?: number }) {
  const { name, colour } = SOURCES[source];

  return (
    <li className="flex flex-col gap-1.5 text-xs" data-fin={state === "running" ? undefined : state}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-gray-900">{name}</span>
        <span
          className={`shrink-0 tabular-nums ${state === "failed" ? "text-[var(--status-bad)]" : "text-gray-500"}`}
          title={state === "failed" ? `${name} gaf een fout of geen antwoord; de pagina toont wat er wel is` : undefined}
        >
          {state === "running" ? "laden…" : state === "failed" ? "mislukt" : ms !== undefined ? `✓ ${seconds(ms)}` : "✓"}
        </span>
      </span>
      <span className="relative block h-1 overflow-hidden rounded-full bg-white/10">
        {state === "running" ? (
          <span className="source-run absolute inset-y-0 left-0 w-1/3 rounded-full" style={{ backgroundColor: colour }} />
        ) : (
          <span className="absolute inset-0 rounded-full" style={{ backgroundColor: state === "failed" ? "var(--status-bad)" : colour }} />
        )}
      </span>
    </li>
  );
}
