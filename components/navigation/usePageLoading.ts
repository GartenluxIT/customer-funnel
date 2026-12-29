"use client";

import { useEffect, useState } from "react";

/** Header buttons while the page loads: look switched off and do not react, all three the same. */
export const HEADER_BUTTON_LOADING = "pointer-events-none opacity-50";

/**
 * The page you are looking at. Next.js keeps pages you visited before in the background, hidden; those are skipped.
 */
export function visiblePage(): HTMLElement | null {
    return Array.from(document.querySelectorAll<HTMLElement>("main.dashboard-page")).find((m) => m.getClientRects().length > 0) ?? null;
}

/**
 * True while the page is still loading: there is no page yet, or the loading skeleton (PageLoading, aria-busy) is shown.
 * Watches the page itself, so it also follows another tab or period without router hooks.
 */
export function usePageLoading() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let frame = 0;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const page = visiblePage();
                setLoading(!page || page.getAttribute("aria-busy") === "true");
            });
        };
        update();
        const observer = new MutationObserver(update);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-busy"] });
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);

    return loading;
}