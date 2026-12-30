import { startedSources } from "@/lib/source-progress";
import { SOURCES, type SourceKey } from "@/components/loading/sources";
import SourceProgress from "@/components/loading/SourceProgress";

const ORDER = Object.keys(SOURCES) as SourceKey[];

/**
 * The loading lines at the top of the page, also after loading: per source how long it took, or that it failed.
 * Sections that are still loading in the background (on the Overzicht: klantreis, afspraken, per instroomweek,
 * snelheid van opvolgen) keep moving until they are in, so "x van y binnen" only reaches 100% when the page is complete.
 * Hidden unless the toggle "Laadtijden" in the tab bar is on (it sets data-source-lines on <html>). Never in the PDF.
 * Lists exactly what this page fetched, so it needs no list of its own. Placed by PeriodCard, which every page has.
 */
export default function SourceSummary() {
  const sources = startedSources().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  if (sources.length === 0) return null;

  return (
    <div className="source-summary col-span-full mb-6 w-full">
      <style href="source-summary" precedence="default">{`
        .source-summary { display: none; }
        html[data-source-lines] .source-summary { display: block; }
        html.pdf-light .source-summary { display: none !important; }
        .source-summary .source-progress { animation: none; opacity: 1; }
      `}</style>
      <SourceProgress sources={sources} message="Laadtijden per bron en per sectie, gerekend vanaf het openen van de pagina" />
    </div>
  );
}