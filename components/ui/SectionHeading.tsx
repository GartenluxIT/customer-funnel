import { HEADING, HEADING_ICONS, SECTION_SPACING, TEXT_META, TEXT_TITLE } from "@/lib/styles";
import { Chevron } from "@/components/ui/CollapsedSection";

/**
 * Section title: plain text with a thin line underneath. Only cards get a box.
 * With children the section can be folded: click the title to close or open it, arrow on the right.
 * Open by default; `defaultOpen={false}` starts it closed. What you fold stays folded while you change the period.
 * A closed section is left out of the PDF.
 */
export default function SectionHeading({
  title,
  subtitle,
  icon,
  accent = "#E8B84A",
  aside,
  unavailable,
  defaultOpen = true,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: string;
  aside?: React.ReactNode;
  /** Reason there is no data for this period. Set → muted title with the reason on the right. */
  unavailable?: string;
  defaultOpen?: boolean;
  /** The content of the section. Set → the section can be folded. */
  children?: React.ReactNode;
}) {
  const foldable = children !== undefined;
  // closed sections sit close together like a list; an open one gets the normal space around it
  const spacing = foldable ? "mt-8 mb-0 group-open:mt-[var(--section-gap)] group-open:mb-6" : SECTION_SPACING;
  const heading = (
    <div className={`${spacing} ${HEADING} ${unavailable ? "border-dashed" : ""}`}>
      <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: unavailable ? "#6B7280" : accent }} />
      {HEADING_ICONS && icon && <span className={`h-7 w-7 shrink-0 ${unavailable ? "opacity-40 grayscale" : ""}`}>{icon}</span>}

      {/* the title keeps room; text on the right may take at most half the width and wraps there */}
      <div className="min-w-[10rem] flex-1">
        <h2 className={`${TEXT_TITLE} ${unavailable ? "!text-gray-500" : ""}`}>{title}</h2>
        {subtitle && <p className={`mt-0.5 ${TEXT_META}`}>{subtitle}</p>}
      </div>

      {unavailable ? (
        <div className="max-w-[50%] text-right">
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
        aside && <div className="max-w-[50%] text-right">{aside}</div>
      )}
      {foldable && <Chevron />}
    </div>
  );

  if (!foldable) return heading;
  return (
    <details open={defaultOpen} className="group">
      <summary className="cursor-pointer list-none select-none rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-white/30 [&::-webkit-details-marker]:hidden">{heading}</summary>
      {children}
    </details>
  );
}