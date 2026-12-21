import { STATUS_BAD, STATUS_GOOD, STATUS_WARNING } from "@/lib/styles";

export type StatusLevel = "good" | "warning" | "bad";

const COLOURS: Record<StatusLevel, string> = { good: STATUS_GOOD, warning: STATUS_WARNING, bad: STATUS_BAD };

export const statusColour = (level: StatusLevel) => COLOURS[level];

/** A status as icon + word in its colour (never colour alone): ✓ good, ! warning, ✕ bad. */
export default function StatusLabel({ level, children }: { level: StatusLevel; children: React.ReactNode }) {
    return (
        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: COLOURS[level] }}>
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                {level === "good" && <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
                {level === "warning" && <path d="M8 3.5v5.5M8 12v.1" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
                {level === "bad" && <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
            {children}
        </span>
    );
}