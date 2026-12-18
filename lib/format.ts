/**
 * All number formatting for the dashboard in one place, so every page shows numbers the same way.
 * Rule of thumb: show as much precision as helps a decision, no more.
 */
const nl = (options: Intl.NumberFormatOptions) => new Intl.NumberFormat("nl-NL", options);

const euroCents = nl({ style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const euroWhole = nl({ style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const whole = nl({ maximumFractionDigits: 0 });
const oneDecimal = nl({ maximumFractionDigits: 1 });

/** Cents only under € 100 (a cost per click of € 1,37 needs them, € 48.695 does not). */
export const formatEuro = (v: number) => (Math.abs(v) < 100 ? euroCents : euroWhole).format(v);

/** Whole numbers from 100 up, one decimal below (e.g. an average of 2,4 pages). */
export const formatNumber = (v: number) => (Math.abs(v) < 100 ? oneDecimal : whole).format(v);

/** A value that is already a percentage, e.g. 12.34 → "12,3%". */
export const formatPercent = (v: number) => `${oneDecimal.format(v)}%`;

/** A fraction as a percentage, e.g. 0.1234 → "12,3%". */
export const formatShare = (fraction: number) => formatPercent(fraction * 100);

/** Size of a change for the comparison badges: one decimal under 10%, whole numbers above (43%, not 43,7%). */
export const formatChange = (fraction: number) => {
    const pct = Math.abs(fraction * 100);
    return `${(pct < 10 ? oneDecimal : whole).format(pct)}%`;
};

/** Seconds as "2m 05s". */
export const formatDuration = (seconds: number) =>
    `${Math.floor(seconds / 60)}m ${String(Math.round(seconds % 60)).padStart(2, "0")}s`;

/** Always with cents, e.g. "€ 566.242,13". For the cost overview, which follows the invoices to the cent. */
export const formatEuroExact = (v: number) => euroCents.format(v);