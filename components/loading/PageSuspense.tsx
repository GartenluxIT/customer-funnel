import { Suspense } from "react";
import KeyBySearch from "@/components/loading/KeyBySearch";

/**
 * The loading boundary of a page: shows `fallback` (the skeleton with the loading lines per source) while the page
 * loads, also after picking another period. A plain <Suspense> only shows it on the first visit: on a period change
 * React keeps the old page until the new one is ready. The outer boundary is needed because reading the URL
 * (KeyBySearch) can only happen while the page is being served.
 */
export default function PageSuspense({ fallback, children }: { fallback: React.ReactNode; children: React.ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <KeyBySearch>
        <Suspense fallback={fallback}>{children}</Suspense>
      </KeyBySearch>
    </Suspense>
  );
}
