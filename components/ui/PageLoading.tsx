import LoadingBar from "@/components/ui/LoadingBar";
import { CARD, CARD_HIGHLIGHT, HEADING, SECTION_SPACING, TEXT_META } from "@/lib/styles";

/** Grey pulsing placeholder for a line of text or a number. */
function Block({ className = "" }: { className?: string }) {
    return <div className={`animate-pulse rounded bg-white/10 ${className}`} />;
}

/** Same shape as a KpiCard: icon + label on top, the number left and the comparison right. */
function CardSkeleton({ large = false }: { large?: boolean }) {
    return (
        <div className={`flex flex-col gap-2.5 ${large ? `px-5 py-4 ${CARD_HIGHLIGHT}` : `px-4 py-3.5 ${CARD}`}`}>
            <div className="flex items-center gap-2">
                <div className="h-6 w-6 shrink-0 animate-pulse rounded-full bg-white/10" />
                <Block className="h-3.5 w-1/3" />
            </div>
            <div className="flex items-center justify-between gap-4">
                <Block className={large ? "h-9 w-28" : "h-8 w-24"} />
                <div className="flex items-center gap-2">
                    <Block className="h-3 w-24" />
                    <Block className="h-4 w-12 rounded-full" />
                </div>
            </div>
        </div>
    );
}

/** Same shape as a SectionHeading: gold bar, title and subtitle, thin line underneath. */
function HeadingSkeleton() {
    return (
        <div className={`${SECTION_SPACING} ${HEADING}`}>
            <span className="h-5 w-1 shrink-0 rounded-full bg-[#E8B84A]/40" />
            <div className="flex flex-1 flex-col gap-1.5">
                <Block className="h-5 w-44" />
                <Block className="h-3 w-64" />
            </div>
        </div>
    );
}

/** Same shape as a ChannelColumn header: small colour bar and a name. */
function ColumnHeaderSkeleton() {
    return (
        <div className="flex items-center gap-2 pb-2">
            <Block className="h-3 w-6 rounded-full" />
            <Block className="h-3.5 w-24" />
        </div>
    );
}

/**
 * Placeholder page while data is fetched. Same layout as the real pages (period line, optional summary row,
 * section title, columns of cards), so nothing jumps when the data arrives.
 */
export default function PageLoading({
    message = "Gegevens ophalen uit HubSpot, Meta en Google…",
    cards = 8,
    summary = false,
    columns = 4,
}: {
    message?: string;
    /** Total number of placeholder cards, spread over the columns. */
    cards?: number;
    /** Show the row of four large cards at the top, as on most pages. */
    summary?: boolean;
    /** Number of columns (countries, channels…) on a wide screen. */
    columns?: 2 | 3 | 4;
}) {
    const perColumn = Math.max(1, Math.ceil(cards / columns));
    const grid = columns === 4 ? "xl:grid-cols-4" : columns === 3 ? "xl:grid-cols-3" : "";

    return (
        <main className="dashboard-page" aria-busy="true">
            <LoadingBar />

            {/* where the period line will be: the message with a small gold spinner */}
            <p className={`flex items-center gap-2 text-sm ${TEXT_META}`}>
                <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/15 border-t-[#E8B84A]" />
                {message}
            </p>

            {summary && (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }, (_, i) => (
                        <CardSkeleton key={i} large />
                    ))}
                </div>
            )}

            <HeadingSkeleton />
            <div className={`grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 ${grid}`}>
                {Array.from({ length: columns }, (_, c) => (
                    <div key={c} className="flex flex-col gap-3">
                        <ColumnHeaderSkeleton />
                        {Array.from({ length: perColumn }, (_, i) => (
                            <CardSkeleton key={i} />
                        ))}
                    </div>
                ))}
            </div>
        </main>
    );
}