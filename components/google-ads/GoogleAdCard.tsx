import type { GoogleAd } from "@/lib/google/google-ads-creatives";
import { CARD, HOVER, TEXT_META } from "@/lib/styles";
import { formatEuro, formatNumber, formatShare } from "@/lib/format";
import Flag from "@/components/ui/Flag";

const STATUS: Record<string, string> = { ENABLED: "Actief", PAUSED: "Gepauzeerd", REMOVED: "Verwijderd" };
const TYPE: Record<GoogleAd["type"], string> = { search: "Zoeken", display: "Display", video: "Video", other: "Overig" };

/**
 * A search ad as it roughly appears in the results: label, web address, headlines, description.
 * Always light, like a search page, so it reads as a preview and not as part of the dashboard.
 * Google shows a mix of the headlines; this shows the pinned ones first, then the first ones written.
 */
function SearchPreview({ ad }: { ad: GoogleAd }) {
    let host = "";
    try {
        host = ad.url ? new URL(ad.url).hostname.replace(/^www\./, "") : "";
    } catch { }
    return (
        <div className="flex h-full flex-col justify-center gap-1 bg-[#FFFFFF] p-5 text-left">
            <span className="text-[11px] font-bold text-[#202124]">Gesponsord</span>
            {host && <span className="truncate text-xs text-[#4D5156]">{host}</span>}
            <span className="line-clamp-3 text-base leading-snug text-[#1A0DAB]">{ad.headlines.slice(0, 3).join(" | ") || "Geen koppen"}</span>
            <span className="line-clamp-3 text-xs leading-relaxed text-[#4D5156]">{ad.descriptions.slice(0, 2).join(" ")}</span>
        </div>
    );
}

/** One Google ad: preview, rank, campaign and the four numbers that say how it did. */
export default function GoogleAdCard({ ad, rank }: { ad: GoogleAd; rank: number }) {
    const cpa = ad.conversions ? ad.spend / ad.conversions : null;
    const ctr = ad.impressions ? ad.clicks / ad.impressions : 0;

    return (
        <article className={`flex flex-col overflow-hidden ${CARD} ${HOVER}`}>
            <div className="relative aspect-square bg-black/20">
                {ad.image ? (
                    // through our own route, so the PDF button may copy the image
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={`/api/ad-image?url=${encodeURIComponent(ad.image)}`}
                        alt={ad.headlines[0] ?? ad.adGroup}
                        loading="lazy"
                        className="h-full w-full object-cover"
                    />
                ) : ad.type === "search" || ad.headlines.length > 0 ? (
                    <SearchPreview ad={ad} />
                ) : (
                    <div className={`flex h-full items-center justify-center ${TEXT_META}`}>Geen voorbeeld beschikbaar</div>
                )}
                <span className="absolute left-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#E8B84A] px-2 text-sm font-bold text-[#1B2A44]">
                    {rank}
                </span>
                <div className="absolute right-2 top-2 flex gap-1">
                    <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]">{TYPE[ad.type]}</span>
                    {ad.status && <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]">{STATUS[ad.status] ?? ad.status}</span>}
                </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-semibold text-gray-900" title={ad.adGroup}>
                        {ad.adGroup}
                    </h3>
                    <p className={`mt-0.5 flex items-center gap-1.5 truncate ${TEXT_META}`} title={ad.campaign}>
                        {ad.country && ["DE", "NL", "BE"].includes(ad.country) && (
                            <span className="flex h-3 w-4 shrink-0 items-center">
                                <Flag code={ad.country} />
                            </span>
                        )}
                        {ad.campaign}
                    </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                        <dt className="text-gray-500">Kosten</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatEuro(ad.spend)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Conversies</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatNumber(ad.conversions)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Kosten per conversie</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{cpa === null ? "geen conversies" : formatEuro(cpa)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Klikratio</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatShare(ctr)}</dd>
                    </div>
                </dl>

                {ad.url && (
                    <a
                        href={ad.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-auto inline-flex items-center gap-1 truncate text-xs font-medium text-[#E8B84A] hover:underline"
                    >
                        Landingspagina
                        <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
                            <path d="M6 3h7v7M13 3 5 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </a>
                )}
            </div>
        </article>
    );
}