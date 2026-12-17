/**
 * The dashboard's card styles in one place. Change a value here and every
 * card, heading, period block and collapsible section follows.
 */

/** Cards with figures, the period block and section headings. */
export const CARD = "rounded-md border border-white/10 bg-white/[0.04] shadow-md shadow-black/20";

/** A card, heading or section for which there is no data. */
export const CARD_UNAVAILABLE = "rounded-md border border-dashed border-gray-500/50 bg-surface/40";

/** Collapsible sections: same border, darker fill so the cards inside stand out. */
export const PANEL = "rounded-md border border-white/10 bg-black/10 shadow-md shadow-black/20";

/** Hover effect for clickable or highlighted blocks. */
export const HOVER = "transition-colors hover:border-white/20";

/** Section titles: plain text with a thin line underneath, no box. */
export const HEADING = "flex items-center gap-3 border-b border-white/10 pb-3";

/** Small muted remark under a block, e.g. why something is missing. One line instead of an empty card. */
export const NOTE = "flex items-start gap-2 text-xs text-gray-500";