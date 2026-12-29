"use client";

import { useEffect, useRef } from "react";

/**
 * Collapsible block that is closed every time the page is shown.
 * The effect also runs when Next.js brings a page back from its route cache, so a block opened earlier
 * is closed again after switching tabs.
 */
export default function CollapsedSection({ heading, children }: { heading: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, []);

  return (
    <details ref={ref} className="group">
      <summary className="cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">{heading}</summary>
      {children}
    </details>
  );
}

/**
 * Chevron for the right side of a section heading: points down when closed, up when open.
 * Inside a <details> it follows that block; `open` turns it up without one (the loading skeleton).
 */
export function Chevron({ open = false }: { open?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`h-5 w-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180 ${open ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}