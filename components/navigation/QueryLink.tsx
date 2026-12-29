"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * A link to another page that keeps the chosen period, comparison and filters (the query string).
 * A link to a part of the same page ("#afspraken") stays a plain anchor, and opens that section if it is folded.
 */
export default function QueryLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const query = useSearchParams().toString();
  if (href.startsWith("#")) {
    // a folded section is opened first, otherwise the link would land on a bare title
    const openTarget = () => {
      const target = document.getElementById(href.slice(1));
      const folded = target?.querySelector("details") ?? target?.closest("details");
      if (folded) folded.open = true;
    };
    return (
      <a href={href} className={className} onClick={openTarget}>
        {children}
      </a>
    );
  }
  return (
    <Link href={query ? `${href}?${query}` : href} className={className}>
      {children}
    </Link>
  );
}
