"use client";

import { useState } from "react";
import SectionHeading from "@/components/ui/SectionHeading";

export type CountryOption = {
    key: string;
    /** Name for the tooltip and screen readers, e.g. "Duitsland". */
    label: string;
    /** Flag; without it the label is shown as text ("Alle landen"). */
    icon?: React.ReactNode;
};

/**
 * A section title with country buttons on the right. All panels are rendered on the server,
 * so switching is instant: no reload, no new API calls. Starts on the first option (all countries).
 */
export default function CountrySwitch({
    title,
    subtitle,
    options,
    panels,
}: {
    title: string;
    subtitle?: string;
    options: CountryOption[];
    /** The content per option key. */
    panels: Record<string, React.ReactNode>;
}) {
    const [active, setActive] = useState(options[0]?.key);
    const current = options.find((o) => o.key === active);

    return (
        <>
            <SectionHeading
                title={current && current.key !== options[0]?.key ? `${title} · ${current.label}` : title}
                subtitle={subtitle}
                aside={
                    <div role="group" aria-label="Kies een land" className="inline-flex rounded-md border border-white/10 bg-black/10 p-1">
                        {options.map((o) => {
                            const on = o.key === active;
                            return (
                                <button
                                    key={o.key}
                                    type="button"
                                    onClick={() => setActive(o.key)}
                                    aria-pressed={on}
                                    title={o.label}
                                    className={`flex h-8 items-center justify-center rounded px-3 text-sm font-medium transition-colors ${on ? "bg-[#E8B84A] text-[#1B2A44]" : "text-gray-500 hover:bg-white/5 hover:text-gray-900"
                                        }`}
                                >
                                    {o.icon ? (
                                        <span className={`flex h-4 w-6 items-center ${on ? "" : "opacity-70"}`}>
                                            {o.icon}
                                            <span className="sr-only">{o.label}</span>
                                        </span>
                                    ) : (
                                        o.label
                                    )}
                                </button>
                            );
                        })}
                    </div>
                }
            />
            {active && panels[active]}
        </>
    );
}