"use client";

import Link, { useLinkStatus } from "next/link";
import LoadingBar from "@/components/ui/LoadingBar";

/** Shows the loading bar as soon as a tab is clicked, until the new page is there. */
function PendingBar() {
    const { pending } = useLinkStatus();
    return pending ? <LoadingBar label="Pagina laden" /> : null;
}

export default function TabLink({
    href,
    className,
    current,
    children,
}: {
    href: string;
    className: string;
    current: boolean;
    children: React.ReactNode;
}) {
    return (
        <Link href={href} aria-current={current ? "page" : undefined} className={className}>
            {children}
            <PendingBar />
        </Link>
    );
}