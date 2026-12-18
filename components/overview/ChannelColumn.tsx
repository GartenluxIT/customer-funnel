import { TEXT_META } from "@/lib/styles";

/**
 * One column: a small header with the channel colour (or an icon such as a flag), its cards stacked underneath.
 * Used for channels on the overview and for groups and countries on the Analytics page.
 */
export default function ChannelColumn({
    name,
    description,
    colour,
    icon,
    children,
}: {
    name: string;
    description?: string;
    /** Channel colour, or several for a multi-colour bar (Google). */
    colour?: string | readonly string[];
    /** Shown instead of the colour bar, e.g. a country flag. */
    icon?: React.ReactNode;
    children: React.ReactNode;
}) {
    const colours = colour === undefined ? [] : typeof colour === "string" ? [colour] : colour;
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-2 pb-1">
                {icon ? (
                    <span className="flex h-4 w-6 shrink-0 items-center">{icon}</span>
                ) : (
                    colours.length > 0 && (
                        <span className="flex h-3 w-6 shrink-0 overflow-hidden rounded-full">
                            {colours.map((c, i) => (
                                <span key={i} className="h-full flex-1" style={{ backgroundColor: c }} />
                            ))}
                        </span>
                    )
                )}
                <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-900">{name}</h3>
                {description && <span className={`truncate ${TEXT_META}`}>{description}</span>}
            </div>
            {children}
        </div>
    );
}