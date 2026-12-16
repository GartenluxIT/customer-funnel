import type { AdsCampaign } from "@/lib/google-ads";

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euro2 = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
const getal = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });

const STATUS: Record<string, string> = { ENABLED: "actief", PAUSED: "gepauzeerd", REMOVED: "verwijderd" };

/** Campagnes met kosten in de periode, van duur naar goedkoop. */
export default function CampagneTabel({ campagnes, max = 10 }: { campagnes: AdsCampaign[]; max?: number }) {
    if (campagnes.length === 0) {
        return <p className="text-sm text-gray-500">Geen campagnes met kosten in deze periode.</p>;
    }

    const getoond = campagnes.slice(0, max);
    const rest = campagnes.length - getoond.length;

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b border-gray-500/30 text-left">
                        <th className="py-3 pr-4 font-medium text-gray-500">Campagne</th>
                        <th className="px-3 py-3 text-right font-medium text-gray-500">Kosten</th>
                        <th className="px-3 py-3 text-right font-medium text-gray-500">Klikken</th>
                        <th className="px-3 py-3 text-right font-medium text-gray-500">CPC</th>
                        <th className="px-3 py-3 text-right font-medium text-gray-500">Conversies</th>
                        <th className="px-3 py-3 text-right font-medium text-gray-500">Kosten / conv.</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-500/20">
                    {getoond.map((c) => (
                        <tr key={c.id}>
                            <td className="max-w-xs py-3 pr-4 text-gray-900">
                                <span className="block truncate" title={c.naam}>{c.naam}</span>
                                {c.status !== "ENABLED" && (
                                    <span className="text-xs text-gray-500">{STATUS[c.status] ?? c.status.toLowerCase()}</span>
                                )}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums text-gray-900">{euro.format(c.spend)}</td>
                            <td className="px-3 py-3 text-right tabular-nums text-gray-900">{getal.format(c.clicks)}</td>
                            <td className="px-3 py-3 text-right tabular-nums text-gray-900">{euro2.format(c.cpc)}</td>
                            <td className="px-3 py-3 text-right tabular-nums text-gray-900">{getal.format(c.conversions)}</td>
                            <td className="px-3 py-3 text-right tabular-nums text-gray-900">
                                {c.conversions ? euro2.format(c.costPerConversion) : <span className="text-gray-500">–</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {rest > 0 && <p className="mt-2 text-xs text-gray-500">en nog {rest} campagne(s) met lagere kosten</p>}
        </div>
    );
}