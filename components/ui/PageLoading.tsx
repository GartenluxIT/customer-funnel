import LoadingBar from "@/components/ui/LoadingBar";
import { Chevron } from "@/components/ui/CollapsedSection";
import { CARD, CARD_HIGHLIGHT, HEADING, SECTION_SPACING, TEXT_META } from "@/lib/styles";

/**
 * A block of the page while it loads: a section title with columns of cards underneath.
 * `columns` = the number of cards in each column, e.g. [4, 5, 3, 1, 4] for the five channel columns.
 * `collapsed` = a block that is closed when the page loads (CollapsedSection): only its title, arrow down.
 * Every other section is open, like on the real page: arrow up.
 */
export type LoadingSection = { columns: number[] } | { collapsed: true };

/** What a page looks like, so its loading state has the same shape. The layouts per page are in loadingLayouts.ts. */
export type LoadingLayout = {
    /** A row of choice buttons at the top (website, per land / per verkoper). */
    choice?: boolean;
    /** The row of four large summary cards. */
    summary?: boolean;
    /** A funnel row with this many steps (cards with arrows in between). */
    funnel?: { steps: number; large?: boolean };
    sections?: LoadingSection[];
};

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
                <Block className={large ? "h-9 w-28" : "h-8 w-20"} />
                <div className="flex items-center gap-2">
                    <Block className="h-3 w-16" />
                    <Block className="h-4 w-10 rounded-full" />
                </div>
            </div>
        </div>
    );
}

/** Same shape as a foldable SectionHeading: gold bar, title and subtitle, arrow, thin line underneath. */
function HeadingSkeleton({ closed = false }: { closed?: boolean }) {
    return (
        <div className={`${SECTION_SPACING} ${HEADING}`}>
            <span className="h-5 w-1 shrink-0 rounded-full bg-[#E8B84A]/40" />
            <div className="flex flex-1 flex-col gap-1.5">
                <Block className="h-5 w-44" />
                <Block className="h-3 w-64" />
            </div>
            <Chevron open={!closed} />
        </div>
    );
}

/** The same responsive columns as the real pages use for 1 to 6 columns. */
const GRID: Record<number, string> = {
    1: "",
    2: "md:grid-cols-2",
    3: "md:grid-cols-2 xl:grid-cols-3",
    4: "md:grid-cols-2 xl:grid-cols-4",
    5: "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5",
    6: "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6",
};

function SectionSkeleton(section: LoadingSection) {
    if ("collapsed" in section) return <HeadingSkeleton closed />;
    const { columns } = section;
    return (
        <>
            <HeadingSkeleton />
            <div className={`grid grid-cols-1 gap-x-6 gap-y-8 ${GRID[Math.min(columns.length, 5)] ?? GRID[4]}`}>
                {columns.map((count, c) => (
                    <div key={c} className="flex flex-col gap-3">
                        {/* column header: small colour bar or flag, and a name */}
                        <div className="flex items-center gap-2 pb-2">
                            <Block className="h-3 w-6 rounded-full" />
                            <Block className="h-3.5 w-24" />
                        </div>
                        {Array.from({ length: count }, (_, i) => (
                            <CardSkeleton key={i} />
                        ))}
                    </div>
                ))}
            </div>
        </>
    );
}

function FunnelSkeleton({ steps, large }: { steps: number; large?: boolean }) {
    const columns = Array.from({ length: steps }, () => "minmax(0,1fr)").join(" auto ");
    return (
        <>
            <HeadingSkeleton />
            <div
                className="grid grid-cols-1 items-stretch gap-2 xl:gap-3 xl:[grid-template-columns:var(--funnel-cols)]"
                style={{ "--funnel-cols": columns } as React.CSSProperties}
            >
                {Array.from({ length: steps }, (_, i) => (
                    <div key={i} className="contents">
                        {i > 0 && (
                            <div className="flex items-center justify-center">
                                <Block className="h-3 w-8" />
                            </div>
                        )}
                        <CardSkeleton large={large} />
                    </div>
                ))}
            </div>
        </>
    );
}

/**
 * Placeholder page while data is fetched, in the same layout as the real page,
 * so nothing jumps when the data arrives. Pass a layout from loadingLayouts.ts.
 */
export default function PageLoading({
    message = "Gegevens ophalen…",
    choice = false,
    summary = false,
    funnel,
    sections,
    cards = 8,
    columns = 4,
}: LoadingLayout & {
    message?: string;
    /** Older way of calling: `cards` spread over `columns`, one section. Used only when `sections` is not given. */
    cards?: number;
    columns?: number;
}) {
    const blocks = sections ?? [{ columns: Array.from({ length: columns }, () => Math.max(1, Math.ceil(cards / columns))) }];
    return (
        <main className="dashboard-page" aria-busy="true">
            <LoadingBar />

            {choice && (
                <div className="mb-4 flex items-center gap-3">
                    <Block className="h-3.5 w-16" />
                    <Block className="h-10 w-80 rounded-md" />
                </div>
            )}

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

            {funnel && <FunnelSkeleton steps={funnel.steps} large={funnel.large} />}

            {blocks.map((s, i) => (
                <SectionSkeleton key={i} {...s} />
            ))}
        </main>
    );
}