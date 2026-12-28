import { Suspense } from "react";
import { getLeadSources, type LeadSource, type Top } from "@/lib/metrics/lead-sources";
import { formatNumber, formatShare } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import { CARD, NOTE, TEXT_META } from "@/lib/styles";

/**
 * Where the HubSpot leads come from, per original source, with the details HubSpot keeps.
 * Made to find out what is inside "Direct & overig" on Overzicht.
 */
export default function LeadSourcesSection({ start, end }: { start: Date; end: Date }) {
    return (
        <section>
            <SectionHeading
                title="Waar komen de HubSpot-leads vandaan?"
                subtitle="Per oorspronkelijke bron, met de details die HubSpot erbij bewaart. Zo zie je wat er in “Direct & overig” zit"
            />
            <Suspense fallback={<Notice>Bronnen van de leads ophalen…</Notice>}>
                <Sources start={start} end={end} />
            </Suspense>
        </section>
    );
}

async function Sources({ start, end }: { start: Date; end: Date }) {
    return <LeadSourcesTable {...await getLeadSources(start, end)} />;
}

export function LeadSourcesTable({ total, imported, sources }: { total: number; imported: number; sources: LeadSource[] }) {
    const other = sources.filter((s) => s.channel === "Direct & overig");
    const otherLeads = other.reduce((sum, s) => sum + s.leads, 0);

    return (
        <>
            {total > 0 && otherLeads > 0 && (
                <p className="mb-4 text-sm text-gray-900">
                    <span className="font-semibold">{formatShare(otherLeads / total)}</span> van de {formatNumber(total)} leads valt op Overzicht
                    onder “Direct & overig”. Daarin:{" "}
                    {other
                        .slice(0, 3)
                        .map((s) => `${s.name} (${formatNumber(s.leads)})`)
                        .join(", ")}
                    .
                </p>
            )}
            {imported > 0 && (
                <p className="mb-4 text-sm text-gray-900">
                    <span className="font-semibold">{formatNumber(imported)}</span> contacten kwamen in deze periode binnen via een import: bestaande
                    klanten uit Thinkwise. Die tellen nergens in het dashboard als lead.
                </p>
            )}
            <div className={`overflow-x-auto ${CARD}`}>
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className={`border-b border-white/10 ${TEXT_META}`}>
                            <th className="px-4 py-3 font-medium">Oorspronkelijke bron</th>
                            <th className="px-4 py-3 text-right font-medium">Leads</th>
                            <th className="px-4 py-3 text-right font-medium">Met afspraak</th>
                            <th className="px-4 py-3 font-medium">Detail 1 (drill-down)</th>
                            <th className="px-4 py-3 font-medium">Detail 2 (drill-down)</th>
                            <th className="px-4 py-3 font-medium">Aangemaakt via</th>
                            <th className="px-4 py-3 font-medium">Eerste formulier</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                        {sources.map((s) => (
                            <tr key={s.source} className={`align-top ${s.channel === null ? "opacity-60" : ""}`}>
                                <td className="px-4 py-3">
                                    <span className="block font-semibold text-gray-900">{s.name}</span>
                                    <span className={TEXT_META}>
                                        {s.channel === null ? "bestaande klanten · telt niet mee" : `${s.source || "leeg"} · telt als ${s.channel}`}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                                    <span className="block font-semibold text-gray-900">{formatNumber(s.leads)}</span>
                                    <span className={TEXT_META}>{s.channel === null ? "niet in totaal" : formatShare(s.share)}</span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                                    <span className="block font-semibold text-gray-900">{s.rate === null ? "–" : formatShare(s.rate)}</span>
                                    <span className={TEXT_META}>{formatNumber(s.appointments)}</span>
                                </td>
                                <TopCell top={s.drillDown1} />
                                <TopCell top={s.drillDown2} />
                                <TopCell top={s.createdVia} />
                                <TopCell top={s.firstForm} />
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className={`${NOTE} mt-3`}>
                Per kolom de drie meest voorkomende waarden, met het aantal leads. “Aangemaakt via” zegt hoe het contact in HubSpot kwam: via
                een HubSpot-formulier, een integratie (bijvoorbeeld Facebook Lead Ads), een import of handmatig. Website-formulieren die niet
                via HubSpot lopen, kunnen de bezoeker niet volgen: zulke leads krijgen vaak “Offline bronnen” of “Direct” als bron, ook als
                ze via Google kwamen.
            </p>
        </>
    );
}

function TopCell({ top }: { top: Top }) {
    if (top.length === 0) return <td className="px-4 py-3 text-gray-500">–</td>;
    return (
        <td className="px-4 py-3">
            <ul className="flex max-w-[16rem] flex-col gap-0.5">
                {top.map((t) => (
                    <li key={t.value} className="flex items-baseline gap-1.5 text-xs" title={t.value}>
                        <span className="truncate text-gray-900">{t.value}</span>
                        <span className="shrink-0 tabular-nums text-gray-500">{formatNumber(t.count)}</span>
                    </li>
                ))}
            </ul>
        </td>
    );
}