"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * A link to another page that keeps the chosen period, comparison and filters (the query string).
 * A link to a part of the same page ("#afspraken") stays a plain anchor.
 */
export default function QueryLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
    const query = useSearchParams().toString();
    if (href.startsWith("#")) {
        return (
            <a href={href} className={className}>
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