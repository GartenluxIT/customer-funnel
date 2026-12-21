import { HEADING, HEADING_ICONS, SECTION_SPACING, TEXT_META, TEXT_TITLE } from "@/lib/styles";

/** Section title: plain text with a thin line underneath. Only cards get a box. */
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
    /** Reason there is no data for this period. Set → muted title with the reason on the right. */
    unavailable?: string;
}) {
    return (
        <div className={`${SECTION_SPACING} ${HEADING} ${unavailable ? "border-dashed" : ""}`}>
            <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: unavailable ? "#6B7280" : accent }} />
            {HEADING_ICONS && icon && <span className={`h-7 w-7 shrink-0 ${unavailable ? "opacity-40 grayscale" : ""}`}>{icon}</span>}

            <div className="min-w-0 flex-1">
                <h2 className={`${TEXT_TITLE} ${unavailable ? "!text-gray-500" : ""}`}>{title}</h2>
                {subtitle && <p className={`mt-0.5 ${TEXT_META}`}>{subtitle}</p>}
            </div>

            {unavailable ? (
                <div className="text-right">
                    <p className="flex items-center justify-end gap-1.5 text-sm font-medium text-gray-500">
                        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
                            <path d="M5 15 L15 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        Niet beschikbaar
                    </p>
                    <p className="text-xs text-amber-500">{unavailable}</p>
                </div>
            ) : (
                aside && <div className="text-right">{aside}</div>
            )}
        </div>
    );
}