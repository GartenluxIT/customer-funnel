import TabLink from "@/components/navigation/TabLink";

type Params = Record<string, string | string[] | undefined>;

/**
 * Website choice as buttons side by side: you see at once which sites there are and which one is on.
 * Each button keeps the rest of the URL (period, comparison) and only changes `site`.
 */
export default function SiteTabs({
    options,
    value,
    params,
}: {
    options: { key: string; naam: string }[];
    value: string;
    params: Params;
}) {
    const hrefFor = (site: string) => {
        const query = new URLSearchParams();
        for (const [key, v] of Object.entries(params)) {
            if (typeof v === "string" && key !== "site") query.set(key, v);
        }
        query.set("site", site);
        return `?${query.toString()}`;
    };

    return (
        <nav aria-label="Website" className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-gray-500">Website</span>
            <div className="inline-flex rounded-md border border-white/10 bg-black/10 p-1">
                {options.map((o) => {
                    const current = o.key === value;
                    return (
                        <TabLink
                            key={o.key}
                            href={hrefFor(o.key)}
                            current={current}
                            className={`rounded px-4 py-1.5 text-sm font-medium transition-colors ${current ? "bg-[#E8B84A] text-[#1B2A44]" : "text-gray-500 hover:bg-white/5 hover:text-gray-900"
                                }`}
                        >
                            {o.naam}
                        </TabLink>
                    );
                })}
            </div>
        </nav>
    );
}