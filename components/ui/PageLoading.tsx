import LoadingBar from "@/components/ui/LoadingBar";
import { CARD, CARD_HIGHLIGHT, HEADING, SECTION_SPACING, TEXT_META } from "@/lib/styles";

/** Grey pulsing placeholder for a line of text or a number. */
function Block({ className = "" }: { className?: string }) {
    return <div className={`animate-pulse rounded bg-white/10 ${className}`} />;
}

/** Same shape as a KpiCard: icon + label, the number, two comparison lines with a badge. */
function CardSkeleton({ large = false }: { large?: boolean }) {
    return (
        <div className={`flex flex-col gap-3 ${large ? `px-6 py-5 ${CARD_HIGHLIGHT}` : `px-5 py-4 ${CARD}`}`}>
            <div className="flex items-center gap-2">
                <div className="h-6 w-6 shrink-0 animate-pulse rounded-full bg-white/10" />
                <Block className="h-3.5 w-1/2" />
            </div>
            <Block className={large ? "h-9 w-2/3" : "h-8 w-1/2"} />
            <div className="flex flex-col gap-1.5">
                {[0, 1].map((i) => (
                    <div key={i} className="flex items-center gap-2">
                        <Block className="h-4 w-12 rounded-full" />
                        <Block className="h-3 w-28" />
                    </div>
                ))}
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

/**
 * Placeholder page while data is fetched. It has the same layout as the real page
 * (period line, optional summary row, section title, card grid), so nothing jumps when the data arrives.
 */
export default function PageLoading({
    message = "Gegevens ophalen uit HubSpot, Meta en Google…",
    cards = 6,
    summary = false,
}: {
    message?: string;
    cards?: number;
    /** Show the row of four large cards, as on the Dag, Maand and Flex pages. */
    summary?: boolean;
}) {
    return (
        <main className="dashboard-page" aria-busy="true">
            <LoadingBar />

            {/* where the period line will be: the message with a small gold spinner */}
            <p className={`flex items-center gap-2 ${TEXT_META} text-sm`}>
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
            <div className="card-grid">
                {Array.from({ length: cards }, (_, i) => (
                    <CardSkeleton key={i} />
                ))}
            </div>
        </main>
    );
}