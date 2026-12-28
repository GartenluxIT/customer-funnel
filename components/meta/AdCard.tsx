import type { AdWithCreative } from "@/lib/meta/meta-ads";
import { CARD, HOVER, TEXT_META } from "@/lib/styles";
import { formatEuro, formatNumber, formatShare } from "@/lib/format";
import Flag from "@/components/ui/Flag";

const STATUS: Record<string, string> = {
    ACTIVE: "Actief",
    PAUSED: "Gepauzeerd",
    CAMPAIGN_PAUSED: "Campagne gepauzeerd",
    ADSET_PAUSED: "Advertentieset gepauzeerd",
    ARCHIVED: "Gearchiveerd",
    DELETED: "Verwijderd",
};

/** One ad: its image, rank, name and the four numbers that say how it did. */
export default function AdCard({ ad, rank }: { ad: AdWithCreative; rank: number }) {
    const cpl = ad.leads ? ad.spend / ad.leads : null;
    const ctr = ad.impressions ? ad.linkClicks / ad.impressions : 0;

    return (
        <article className={`flex flex-col overflow-hidden ${CARD} ${HOVER}`}>
            <div className="relative aspect-square bg-black/20">
                {ad.image ? (
                    // through our own route, so the PDF button may copy the image
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={`/api/ad-image?url=${encodeURIComponent(ad.image)}`}
                        alt={ad.title ?? ad.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className={`flex h-full items-center justify-center ${TEXT_META}`}>Geen voorbeeld beschikbaar</div>
                )}
                <span className="absolute left-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#E8B84A] px-2 text-sm font-bold text-[#1B2A44]">
                    {rank}
                </span>
                <div className="absolute right-2 top-2 flex gap-1">
                    {ad.isVideo && <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]">Video</span>}
                    {ad.status && (
                        <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-[#FFFFFF]">{STATUS[ad.status] ?? ad.status}</span>
                    )}
                </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-semibold text-gray-900" title={ad.name}>
                        {ad.name}
                    </h3>
                    <p className={`mt-0.5 flex items-center gap-1.5 truncate ${TEXT_META}`} title={ad.campaign}>
                        {["DE", "NL", "BE"].includes(ad.country) && (
                            <span className="flex h-3 w-4 shrink-0 items-center">
                                <Flag code={ad.country} />
                            </span>
                        )}
                        {ad.campaign}
                    </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                        <dt className="text-gray-500">Uitgaven</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatEuro(ad.spend)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Leads</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatNumber(ad.leads)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Kosten per lead</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{cpl === null ? "geen leads" : formatEuro(cpl)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Linkklikratio</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">{formatShare(ctr)}</dd>
                    </div>
                </dl>

                {ad.previewLink && (
                    <a
                        href={ad.previewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-[#E8B84A] hover:underline"
                    >
                        Bekijk advertentie
                        <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
                            <path d="M6 3h7v7M13 3 5 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </a>
                )}
            </div>
        </article>
    );
}