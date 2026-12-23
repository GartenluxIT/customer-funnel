/**
 * The dashboard's card styles in one place. Change a value here and every
 * card, heading, period block and collapsible section follows.
 */

/** Cards with figures, the period block and section headings. */
export const CARD = "rounded-md border border-card-border bg-card shadow-sm shadow-black/10";

/** A card, heading or section for which there is no data. */
export const CARD_UNAVAILABLE = "rounded-md border border-dashed border-gray-500/50 bg-surface/40";

/** Collapsible sections: same border, darker fill so the cards inside stand out. */
export const PANEL = "rounded-md border border-white/10 bg-black/10 shadow-md shadow-black/20";

/** Hover effect for clickable or highlighted blocks. */
export const HOVER = "transition-colors hover:border-white/25";

/** Section titles: plain text with a thin line underneath, no box. */
export const HEADING = "flex items-center gap-3 border-b border-white/10 pb-3";

/** Small muted remark under a block, e.g. why something is missing. One line instead of an empty card. */
export const NOTE = "flex items-start gap-2 text-xs text-gray-500";

/** The headline cards at the top of a page: same card, a touch brighter so the eye lands there first. */
export const CARD_HIGHLIGHT = "rounded-md border border-card-border bg-card-highlight shadow-sm shadow-black/10";

/** Comparison badges: soft background, light text that stays readable on the dark navy. */
export const BADGE = "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums";
export const BADGE_GOOD = "bg-[var(--status-good)]/15 text-[var(--status-good)]";
export const BADGE_BAD = "bg-[var(--status-bad)]/15 text-[var(--status-bad)]";
export const BADGE_NEUTRAL = "bg-white/10 text-gray-500";

/* Typography: four sizes for the whole dashboard. Numbers always use tabular figures so columns line up. */
/** Section and block titles. */
export const TEXT_TITLE = "text-lg font-semibold tracking-tight text-gray-900";
/** Card labels and column headers. */
export const TEXT_LABEL = "text-sm font-medium text-gray-500";
/** The number on a card; the large variant is for the summary row. */
export const TEXT_VALUE = "text-3xl font-semibold tracking-tight tabular-nums text-gray-900";
export const TEXT_VALUE_LARGE = "text-4xl font-semibold tracking-tight tabular-nums text-gray-900";
/** Subtitles, comparisons and remarks. */
export const TEXT_META = "text-xs text-gray-500";

/*
 * Colour use. Colour only where it means something:
 *  - channel colour: the small bar above each channel column (and flags for countries)
 *  - green / red: better or worse in the comparison badges
 *  - gold: the brand accent on section titles
 * Card icons stay quiet so the numbers stand out. Set ICON_STYLE to "colour" to bring the coloured icons back.
 */
export const ICON_STYLE: "quiet" | "colour" = "quiet";
/** Quiet icons: a dark disc with a light symbol, the same on every card. */
export const ICON_QUIET_DISC = "#43577A";
export const ICON_QUIET_SYMBOL = "#DCE4EE";
/** Icons next to section titles. Off: the gold bar and the title are enough. */
export const HEADING_ICONS = false;

/*
 * Vertical rhythm. A section title sits clearly closer to its own content than to the block above it,
 * so the eye groups them: lots of room above a title, moderate room below it.
 */
/** Space above and below a section title. */
export const SECTION_SPACING = "mt-[var(--section-gap)] mb-6";

/* Status against a target. Always shown with an icon and a word, never colour alone. */
/* The colours themselves are CSS variables (components/navigation/pdf-theme.css), so the PDF can use darker ones. */
export const STATUS_GOOD = "var(--status-good)";
export const STATUS_WARNING = "var(--status-warning)";
export const STATUS_BAD = "var(--status-bad)";

/** Buttons in the tab bar (date picker, PDF): thin border that turns gold on hover. */
export const HEADER_BUTTON = "rounded-md border border-white/15 transition-colors hover:border-[#E8B84A]";
/** The same button while its panel is open. */
export const HEADER_BUTTON_ACTIVE = "!border-[#E8B84A]";