import LoadingBar from "@/components/ui/LoadingBar";

function Block({ className = "" }: { className?: string }) {
    return <div className={`animate-pulse rounded bg-gray-500/20 ${className}`} />;
}

function CardSkeleton() {
    return (
        <div className="flex items-center gap-5 rounded-sm bg-surface px-6 py-5 shadow-sm">
            <div className="h-16 w-16 shrink-0 animate-pulse rounded-full bg-gray-500/20" />
            <div className="flex flex-1 flex-col gap-2">
                <Block className="h-4 w-1/2" />
                <Block className="h-7 w-2/3" />
                <Block className="h-3 w-1/3" />
            </div>
        </div>
    );
}

/** Placeholder page while data is fetched: loading bar, message and grey pulsing cards. */
export default function PageLoading({
    message = "Gegevens ophalen uit HubSpot, Meta en Google…",
    cards = 6,
}: {
    message?: string;
    cards?: number;
}) {
    return (
        <main className="mx-auto w-full max-w-5xl px-6 py-8" aria-busy="true">
            <LoadingBar />

            <div className="mb-6 flex items-center gap-3 rounded-sm bg-surface px-6 py-5 shadow-sm">
                <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-gray-500/40 border-t-[#E8B84A]" />
                <p className="text-sm font-medium text-gray-900">{message}</p>
            </div>

            <div className="mb-4 flex items-center gap-4 rounded-sm border-l-4 border-[#E8B84A]/40 bg-surface px-5 py-4 shadow-sm">
                <div className="h-10 w-10 animate-pulse rounded-full bg-gray-500/20" />
                <div className="flex flex-1 flex-col gap-2">
                    <Block className="h-5 w-48" />
                    <Block className="h-3 w-32" />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {Array.from({ length: cards }, (_, i) => (
                    <CardSkeleton key={i} />
                ))}
            </div>
        </main>
    );
}