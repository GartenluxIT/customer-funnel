"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

type Option = { key: string; naam: string };

export default function SiteSelect({ options, value }: { options: Option[]; value: string }) {
    const router = useRouter();
    const pathname = usePathname();
    const [isPending, startTransition] = useTransition();

    function change(site: string) {
        const params = new URLSearchParams(window.location.search);
        params.set("site", site);
        startTransition(() => {
            router.replace(`${pathname}?${params}`, { scroll: false });
        });
    }

    return (
        <label className="flex items-center gap-3 text-sm font-medium text-slate-300">
            Website
            <div className="relative">
                <select
                    value={value}
                    onChange={(e) => change(e.target.value)}
                    disabled={isPending}
                    className="appearance-none rounded-md border border-white/15 bg-[#243A5C] py-2 pl-3 pr-9 font-medium text-white
                     [color-scheme:dark] transition-colors hover:border-white/30
                     focus:border-[#E8B84A] focus:outline-none focus:ring-1 focus:ring-[#E8B84A]
                     disabled:opacity-60"
                >
                    {options.map((o) => (
                        <option key={o.key} value={o.key} className="bg-[#1B2A44] text-white">
                            {o.naam}
                        </option>
                    ))}
                </select>

                <svg
                    viewBox="0 0 20 20"
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300"
                    aria-hidden="true"
                >
                    <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            </div>

            {isPending && (
                <span className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-500 border-t-[#E8B84A]" />
                    Laden…
                </span>
            )}
        </label>
    );
}