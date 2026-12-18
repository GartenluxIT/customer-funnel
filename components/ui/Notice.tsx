import { NOTE } from "@/lib/styles";

/** One quiet line of explanation, with a small info icon. Replaces empty "not available" cards. */
export default function Notice({
    children,
    className = "",
    tone = "info",
}: {
    children: React.ReactNode;
    className?: string;
    /** "warning": the numbers above are incomplete. Amber text, same quiet line. */
    tone?: "info" | "warning";
}) {
    return (
        <p className={`${NOTE} ${tone === "warning" ? "!text-amber-400" : ""} ${className}`}>
            <svg viewBox="0 0 20 20" className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M10 9v5M10 6.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>{children}</span>
        </p>
    );
}