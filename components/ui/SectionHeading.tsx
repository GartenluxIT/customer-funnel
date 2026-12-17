import { CARD, CARD_UNAVAILABLE } from "@/lib/styles";

export default function SectionHeading({
    title,
    subtitle,
    icon,
    accent = "#E8B84A",
    aside,
    unavailable,
}: {
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    accent?: string;
    aside?: React.ReactNode;
    /** Reason there is no data for this period. Set → same style as an empty card. */
    unavailable?: string;
}) {
    if (unavailable) {
        return (
            <div className={`mb-4 mt-10 flex items-center gap-4 px-5 py-4 first:mt-0 ${CARD_UNAVAILABLE}`}>
                {icon && <span className="h-10 w-10 shrink-0 opacity-40 grayscale">{icon}</span>}
                <div className="min-w-0 flex-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-gray-500">{title}</h2>
                    {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
                </div>
                <div className="text-right">
                    <p className="flex items-center justify-end gap-2 text-base font-medium text-gray-500">
                        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
                            <path d="M5 15 L15 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        Niet beschikbaar
                    </p>
                    <p className="text-xs text-amber-500">{unavailable}</p>
                </div>
            </div>
        );
    }

    return (
        <div
            className={`mb-4 mt-10 flex items-center gap-4 border-l-4 px-5 py-4 first:mt-0 ${CARD}`}
            style={{ borderLeftColor: accent }}
        >
            {icon && <span className="h-10 w-10 shrink-0">{icon}</span>}
            <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-semibold tracking-tight text-gray-900">{title}</h2>
                {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
            </div>
            {aside && <div className="text-right">{aside}</div>}
        </div>
    );
}
