import { TEXT_META } from "@/lib/styles";

/** One channel as a column: a small header with the channel colour, its cards stacked underneath. */
export default function ChannelColumn({
    name,
    description,
    colour,
    children,
}: {
    name: string;
    description?: string;
    /** Channel colour, or several for a multi-colour bar (Google). */
    colour: string | readonly string[];
    children: React.ReactNode;
}) {
    const colours = typeof colour === "string" ? [colour] : colour;
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-2 pb-1">
                <span className="flex h-3 w-6 shrink-0 overflow-hidden rounded-full">
                    {colours.map((c) => (
                        <span key={c} className="h-full flex-1" style={{ backgroundColor: c }} />
                    ))}
                </span>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-900">{name}</h3>
                {description && <span className={`truncate ${TEXT_META}`}>{description}</span>}
            </div>
            {children}
        </div>
    );
}