"use client";

import { useEffect, useState } from "react";
import TabLink from "@/components/navigation/TabLink";
import { HEADER_BUTTON, HEADER_BUTTON_ACTIVE } from "@/lib/styles";
import { HEADER_BUTTON_LOADING, usePageLoading } from "@/components/navigation/usePageLoading";
import type { DataStatus } from "@/lib/metrics/status";

const REFRESH_MS = 15 * 60_000;

const DOT: Record<DataStatus["level"], string> = {
    good: "bg-[var(--status-good)]",
    warning: "bg-[var(--status-warning)]",
    bad: "bg-[var(--status-bad)]",
};

/**
 * Link to the Datakwaliteit page that also says whether every source is up to date:
 * a coloured dot and the number of notices; hover for the list. Checked when the dashboard opens and every 15 minutes.
 */
export default function DataStatusButton({ href, current }: { href: string; current: boolean }) {
    const [status, setStatus] = useState<DataStatus | null>(null);
    const [failed, setFailed] = useState(false);
    // greyed out while the page loads, like the other header buttons; the status check itself goes on
    const pageLoading = usePageLoading();

    useEffect(() => {
        let cancelled = false;
        const load = () =>
            fetch("/api/status")
                .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
                .then((s: DataStatus) => {
                    if (cancelled) return;
                    setStatus(s);
                    setFailed(false);
                })
                .catch(() => !cancelled && setFailed(true));
        load();
        const timer = setInterval(load, REFRESH_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, []);

    const count = status?.items.length ?? 0;
    const text = failed
        ? "Status onbekend"
        : !status
            ? "Datakwaliteit"
            : count === 0
                ? "Alles actueel"
                : `${count} ${count === 1 ? "melding" : "meldingen"}`;
    const title = failed
        ? "De status kon niet worden opgehaald. Open Datakwaliteit voor de details."
        : !status
            ? "Actualiteit van de bronnen wordt gecontroleerd…"
            : count === 0
                ? "Alle bronnen zijn bijgewerkt. Klik voor de details."
                : `Actualiteit van de bronnen:\n${status.items.map((i) => `• ${i.source}: ${i.text}`).join("\n")}\n\nKlik voor de details.`;

    return (
        <TabLink
            href={href}
            current={current}
            className={`flex h-8 items-center gap-2 whitespace-nowrap px-3 text-sm font-medium ${current ? `text-gray-900 ${HEADER_BUTTON_ACTIVE}` : "text-gray-500 hover:text-gray-900"
                } ${HEADER_BUTTON} ${pageLoading ? HEADER_BUTTON_LOADING : ""}`}
        >
            <span title={title} className="flex items-center gap-2">
                <span
                    className={`h-2 w-2 shrink-0 rounded-full ${failed || !status ? "bg-gray-500/60" : DOT[status.level]} ${!status && !failed ? "animate-pulse" : ""}`}
                    aria-hidden="true"
                />
                <span className="hidden xl:inline">{text}</span>
                {/* narrow screens: only the number; the full text stays readable for screen readers */}
                <span className="xl:hidden" aria-hidden="true">{status && count > 0 ? count : ""}</span>
                <span className="sr-only xl:hidden">{text}</span>
            </span>
        </TabLink>
    );
}