/**
 * Thin loading bar at the top of the screen, in the dashboard's gold accent.
 * Indeterminate: we can't know how long the APIs take, so it keeps sliding.
 */
export default function LoadingBar({ label = "Gegevens laden" }: { label?: string }) {
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-busy="true"
            className="fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-[#E8B84A]/20"
        >
            <div className="loading-bar h-full w-1/3 rounded-full bg-[#E8B84A] shadow-[0_0_8px_#E8B84A]" />
        </div>
    );
}
