import { HEADING } from "@/lib/styles";

/** Collapsible block, e.g. one per country. Same look as a section title, open by default. */
export default function Section({
    title,
    icon,
    iconClassName = "h-6 w-6",
    defaultOpen = true,
    children,
}: {
    title: string;
    icon?: React.ReactNode;
    iconClassName?: string;
    defaultOpen?: boolean;
    children: React.ReactNode;
}) {
    return (
        <details open={defaultOpen} className="group mb-8">
            <summary
                className={`mb-4 cursor-pointer list-none select-none rounded-sm hover:border-white/20 [&::-webkit-details-marker]:hidden ${HEADING}`}
            >
                {icon && <span className={`shrink-0 ${iconClassName}`}>{icon}</span>}
                <h2 className="text-lg font-semibold tracking-tight text-gray-900">{title}</h2>
                <svg
                    viewBox="0 0 20 20"
                    className="ml-auto h-5 w-5 text-gray-500 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                >
                    <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            </summary>
            {children}
        </details>
    );
}