"use client";

import { useEffect, useState } from "react";
import { HEADER_BUTTON } from "@/lib/styles";
import { HEADER_BUTTON_LOADING, usePageLoading, visiblePage } from "@/components/navigation/usePageLoading";

/**
 * Folds every section of the page at once, or opens them all.
 * Is any section open → "Alles inklappen"; all closed → "Alles uitklappen".
 * Folded sections are left out of the PDF, so: fold all, open what you need, print.
 * While the page loads there is nothing to fold yet: the button is then greyed out, like the alerts and PDF buttons.
 */
export default function FoldAllButton() {
    const pageLoading = usePageLoading();
    const [state, setState] = useState<"none" | "someOpen" | "allClosed">("none");

    useEffect(() => {
        let frame = 0;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const sections = foldableSections();
                setState(sections.length === 0 ? "none" : sections.some((d) => d.open) ? "someOpen" : "allClosed");
            });
        };
        update();
        // "toggle" does not bubble, so listen in the capture phase. The observer sees every change of the page:
        // another tab, another period, sections that stream in. So the button needs no router hooks, and renders right away.
        document.addEventListener("toggle", update, true);
        const observer = new MutationObserver(update);
        observer.observe(document.body, { childList: true, subtree: true });
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("toggle", update, true);
            observer.disconnect();
        };
    }, []);

    const loading = pageLoading || state === "none";
    const fold = state !== "allClosed";
    const label = fold ? "Alles inklappen" : "Alles uitklappen";

    return (
        <button
            type="button"
            onClick={() => {
                for (const d of foldableSections()) d.open = !fold;
            }}
            disabled={loading}
            title={fold ? "Klap alle secties van deze pagina in" : "Klap alle secties van deze pagina uit"}
            aria-label={label}
            className={`flex h-8 items-center gap-1.5 px-3 text-sm font-medium text-gray-500 hover:text-gray-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${HEADER_BUTTON} ${loading ? HEADER_BUTTON_LOADING : ""}`}
        >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
                {fold ? (
                    // arrows pointing at each other: close
                    <path d="M6 3.5l4 4 4-4M6 16.5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                    // arrows pointing away from each other: open
                    <path d="M6 7.5l4-4 4 4M6 12.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                )}
            </svg>
            <span className="hidden xl:inline">{label}</span>
        </button>
    );
}

/** The sections of the page you are looking at. Pages Next.js keeps in the background are hidden and left alone. */
function foldableSections() {
    const main = visiblePage();
    return main ? Array.from(main.querySelectorAll("details")) : [];
}