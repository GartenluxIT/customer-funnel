import { PANEL } from "@/lib/styles";

/** Collapsible block, e.g. one per country. Open by default. */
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
        <details open={defaultOpen} className={`group mb-6 ${PANEL}`}>
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-6 py-4 select-none [&::-webkit-details-marker]:hidden">
                {icon && <span className={`shrink-0 ${iconClassName}`}>{icon}</span>}
                <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
                <svg
                    viewBox="0 0 20 20"
                    className="ml-auto h-5 w-5 text-gray-400 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                >
                    <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            </summary>
            <div className="px-6 pb-5">{children}</div>
        </details>
    );
}