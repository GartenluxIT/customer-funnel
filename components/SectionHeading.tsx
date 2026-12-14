export default function SectionHeading({
    title,
    subtitle,
    icon,
    accent = "#E8B84A",
    aside,
}: {
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    accent?: string;
    aside?: React.ReactNode; // bijv. een totaalbedrag rechts in de balk
}) {
    return (
        <div
            className="mb-4 mt-4 flex items-center gap-4 rounded-sm border-l-4 bg-surface px-5 py-4 shadow-sm first:mt-0"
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