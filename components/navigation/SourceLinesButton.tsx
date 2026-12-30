"use client";

import { useEffect, useState } from "react";
import { HEADER_BUTTON, HEADER_BUTTON_ACTIVE } from "@/lib/styles";
import { HEADER_BUTTON_LOADING, usePageLoading } from "@/components/navigation/usePageLoading";

const STORAGE_KEY = "dashboard:source-lines";

/**
 * Toggle "Laadtijden": keeps the loading lines visible at the top of the page after loading, with how long each source
 * took (SourceSummary). Remembered in this browser. While loading, the lines show anyway; the button is greyed out then.
 */
export default function SourceLinesButton() {
  const pageLoading = usePageLoading();
  const [on, setOn] = useState(false);

  // the choice of the last visit; storage can be unavailable (private mode), then simply off
  useEffect(() => {
    try {
      setOn(localStorage.getItem(STORAGE_KEY) === "on");
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-source-lines", on);
    try {
      localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    } catch {}
  }, [on]);

  return (
    <button
      type="button"
      onClick={() => setOn((v) => !v)}
      aria-pressed={on}
      disabled={pageLoading}
      title={on ? "Verberg de laadtijden per bron" : "Toon per bron hoe lang het laden duurde"}
      className={`flex h-8 items-center gap-1.5 px-3 text-sm font-medium text-gray-500 hover:text-gray-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${HEADER_BUTTON} ${
        on ? HEADER_BUTTON_ACTIVE : ""
      } ${pageLoading ? HEADER_BUTTON_LOADING : ""}`}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
        {/* three lines of different length: the loading lines */}
        <path d="M3 5.5h9M3 10h13M3 14.5h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="hidden xl:inline">Laadtijden</span>
    </button>
  );
}
