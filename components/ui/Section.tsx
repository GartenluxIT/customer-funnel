import SectionHeading from "@/components/ui/SectionHeading";

/**
 * Foldable block, e.g. the campaigns per account. Looks and behaves exactly like every other section
 * (SectionHeading with content): gold bar, arrow on the right, open when the page loads, left out of the PDF when closed.
 * Kept as its own name so the pages that use it need no change.
 */
export default function Section({
    title,
    subtitle,
    icon,
    defaultOpen = true,
    children,
}: {
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    /** No longer used (icons follow HEADING_ICONS in lib/styles.ts); still accepted so older calls keep working. */
    iconClassName?: string;
    /** Every section opens when the page loads; false only with a real reason. */
    defaultOpen?: boolean;
    children: React.ReactNode;
}) {
    return (
        <SectionHeading title={title} subtitle={subtitle} icon={icon} defaultOpen={defaultOpen}>
            {children}
        </SectionHeading>
    );
}