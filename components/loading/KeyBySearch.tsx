"use client";

import { Fragment } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Starts the page anew when the period (or another search parameter) changes.
 * Without it React keeps the previous month on screen until the new one is complete, and the loading lines never show.
 */
export default function KeyBySearch({ children }: { children: React.ReactNode }) {
  return <Fragment key={useSearchParams().toString()}>{children}</Fragment>;
}
