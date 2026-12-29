"use client";

import { useState } from "react";
import { HEADER_BUTTON } from "@/lib/styles";
import { HEADER_BUTTON_LOADING, usePageLoading, visiblePage } from "@/components/navigation/usePageLoading";
import "./pdf-theme.css";

/** A4 landscape in mm, with margins. Landscape fits the 4-column layout of the dashboard. */
const PAGE_W = 297;
const PAGE_H = 210;
const MARGIN = 10;
const HEADER_H = 12;
const FOOTER_H = 8;
/**
 * Width in px the page is captured at, the same for every screen. 1280 px on 277 mm of paper makes
 * 14 px text about 8.5 pt and 12 px text about 7.5 pt: readable on paper, with four cards in a row.
 */
const CAPTURE_WIDTH = 1280;
/** Pixels per CSS pixel in the images: 2 gives about 220 dpi on paper, sharp text without huge files. */
const PIXEL_RATIO = 2;
/**
 * The images go into the PDF as JPEG: a page of cards on white is about 20 times smaller than raw pixels
 * (a 5-page PDF of about 2 MB instead of 40 MB). At 0.85 the text stays sharp on paper.
 */
const JPEG_QUALITY = 0.85;
/**
 * A block that is a little too tall for what is left of a page is made up to 12% smaller instead of moving to the
 * next page: two sections then share a page instead of each leaving half a page empty. Text stays above 7.5 pt.
 */
const MAX_SHRINK = 0.88;

/** Tailwind's breakpoints, in px. */
const BREAKPOINTS: Record<string, number> = { "": 0, sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 };

/**
 * The page is captured at CAPTURE_WIDTH, but responsive classes (xl:, 2xl:) follow the width of the browser window.
 * On a wide screen a 2xl:grid-cols-6 row would be squeezed into 1280 px. This sets, for the time of the capture,
 * every grid to the columns it has at CAPTURE_WIDTH (and every column span), as if the window were that wide.
 * Returns a function that puts everything back.
 */
function layoutAsWidth(root: HTMLElement, width: number): () => void {
  const undo: (() => void)[] = [];
  const pick = (el: HTMLElement, kind: "grid-cols" | "col-span") => {
    let best: { bp: number; value: string; arbitrary: boolean } | null = null;
    for (const token of el.classList) {
      const m = token.match(/^(?:(sm|md|lg|xl|2xl):)?(grid-cols|col-span)-(\d+|full|\[.+\])$/);
      const arbitrary = kind === "grid-cols" && /^(?:(sm|md|lg|xl|2xl):)?\[grid-template-columns:/.test(token);
      if (!m && !arbitrary) continue;
      if (m && m[2] !== kind) continue;
      const bp = BREAKPOINTS[(m ? m[1] : token.match(/^(sm|md|lg|xl|2xl):/)?.[1]) ?? ""];
      if (bp > width || (best && bp < best.bp)) continue;
      best = { bp, value: m ? m[3] : "", arbitrary };
    }
    return best;
  };
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[class*="grid-cols-"], [class*="col-span-"]'))) {
    const cols = pick(el, "grid-cols");
    if (cols && !cols.arbitrary && /^\d+$/.test(cols.value)) {
      const before = el.style.gridTemplateColumns;
      el.style.gridTemplateColumns = `repeat(${cols.value}, minmax(0, 1fr))`;
      undo.push(() => (el.style.gridTemplateColumns = before));
    }
    const span = pick(el, "col-span");
    if (span && /^(\d+|full)$/.test(span.value)) {
      const before = el.style.gridColumn;
      el.style.gridColumn = span.value === "full" ? "1 / -1" : `span ${span.value} / span ${span.value}`;
      undo.push(() => (el.style.gridColumn = before));
    }
  }
  return () => undo.forEach((fn) => fn());
}

/**
 * Downloads the current page as a PDF: the dashboard's layout, printed on white (light theme, see pdf-theme.css).
 * Each block of the page (period, summary, every section) is captured as an image and placed on A4 pages;
 * a block that does not fit starts on a new page, so cards are not cut in half.
 * The libraries load only on the first click.
 */
export default function PdfButton({ title }: { title: string }) {
  const [busy, setBusy] = useState(false);
  // nothing to print while the page loads: greyed out, like the other header buttons
  const pageLoading = usePageLoading();
  const [error, setError] = useState<string | null>(null);

  async function download() {
    const main = visiblePage(); // not a page Next.js keeps hidden in the background
    if (!main) return;
    setBusy(true);
    setError(null);

    try {
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      const background = "#FFFFFF";
      // the parts of the period line sit side by side on screen; in the header they are joined with " · "
      const periodEl = main.querySelector<HTMLElement>("[data-pdf-period]");
      const period = periodEl
        ? Array.from(periodEl.children as HTMLCollectionOf<HTMLElement>)
          .map((part) => part.innerText.replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join(" · ") || periodEl.innerText.replace(/\s+/g, " ").trim()
        : "";
      const made = new Date().toLocaleString("nl-NL", { dateStyle: "short", timeStyle: "short" });

      // capture at a fixed desktop width, in the light theme; both are undone in `finally`
      const previousWidth = main.style.width;
      main.style.width = `${CAPTURE_WIDTH}px`;
      const restoreLayout = layoutAsWidth(main, CAPTURE_WIDTH);
      // a section that is folded on screen is left out of the PDF, title included
      const folded = Array.from(main.querySelectorAll<HTMLDetailsElement>("details:not([open])")).map((d) => [d, d.style.display] as const);
      for (const [d] of folded) d.style.display = "none";
      document.documentElement.classList.add("pdf-light");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // let the browser repaint
      // the period line is left out: the same text is in the header of every PDF page
      const isPeriodLine = (el: Element) =>
        el.hasAttribute("data-pdf-period") || (el.children.length === 1 && el.firstElementChild?.hasAttribute("data-pdf-period"));
      const blocks = Array.from(main.children).filter(
        (el): el is HTMLElement =>
          el instanceof HTMLElement && el.offsetHeight > 0 && !el.hasAttribute("data-pdf-skip") && !isPeriodLine(el)
      );
      const canvases: HTMLCanvasElement[] = [];
      const layouts: BlockLayout[] = [];
      try {
        for (const el of blocks) {
          // a section title's top margin "collapses" out of its section: on the page it sits outside the block,
          // in the image it would push the content down and cut off the bottom. flow-root keeps it inside.
          const display = el.style.display;
          if (getComputedStyle(el).display === "block") el.style.display = "flow-root";
          try {
            layouts.push(layoutOf(el));
            canvases.push(await toCanvas(el, { pixelRatio: PIXEL_RATIO, backgroundColor: background, cacheBust: true }));
          } finally {
            el.style.display = display;
          }
        }
      } finally {
        main.style.width = previousWidth;
        restoreLayout();
        for (const [d, display] of folded) d.style.display = display;
        document.documentElement.classList.remove("pdf-light");
      }

      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
      const jpeg = (canvas: HTMLCanvasElement) => canvas.toDataURL("image/jpeg", JPEG_QUALITY);
      const contentW = PAGE_W - 2 * MARGIN;
      const top = MARGIN + HEADER_H + 3; // a little air between the gold line and the first block
      const bottom = PAGE_H - MARGIN - FOOTER_H;
      let y = top;

      const startPage = (first: boolean) => {
        if (!first) pdf.addPage();
        pdf.setTextColor("#111827");
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13);
        pdf.text(`Gartenlüx marketingdashboard · ${title}`, MARGIN, MARGIN + 5);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        pdf.setTextColor("#6B7280");
        pdf.text(period.replace(/[–—]/g, "-"), MARGIN, MARGIN + 9.5);
        pdf.text(`Gemaakt op ${made}`, PAGE_W - MARGIN, MARGIN + 5, { align: "right" });
        pdf.setDrawColor("#D4A23A");
        pdf.setLineWidth(0.4);
        pdf.line(MARGIN, MARGIN + HEADER_H - 1, PAGE_W - MARGIN, MARGIN + HEADER_H - 1);
        y = top;
      };
      startPage(true);

      const contentRoom = bottom - top;
      const place = (canvas: HTMLCanvasElement, h: number, scale = 1) => {
        pdf.addImage(jpeg(canvas), "JPEG", MARGIN, y, contentW * scale, h * scale);
        y += h * scale + 3;
      };

      canvases.forEach((canvas, i) => {
        const h = (canvas.height * contentW) / canvas.width; // height in mm at full content width
        const room = bottom - y;

        // a section title never ends up alone at the bottom: it moves to the next page with what follows.
        // That includes the case where the block after it will move to the next page (see the rule below).
        const next = canvases[i + 1];
        const nextH = next ? (next.height * contentW) / next.width : 0;
        const isTitle = layouts[i].headingOnly && next;
        const roomAfter = room - h - 3;
        // the next block starts on the next page when it does not fit and less than half a page would be left
        // (a block that fits on a page moves whole; a taller one starts on a fresh page, see below)
        const nextMoves = nextH * MAX_SHRINK > roomAfter && roomAfter < contentRoom / 2;
        if (isTitle && y > top && (h + Math.min(nextH, 40) > room || nextMoves)) {
          startPage(false);
          place(canvas, h);
          return;
        }

        if (h <= room) {
          place(canvas, h);
          return;
        }

        // only a little too tall: a bit smaller, on this page
        if (y > top && h <= contentRoom && h * MAX_SHRINK <= room) {
          place(canvas, h, room / h);
          return;
        }

        // too tall for what is left of this page. A block that fits on one page moves to the next page,
        // unless that would leave more than half of this page empty: then it is split, like a block taller than a page.
        if (h <= contentRoom && y > top && room < contentRoom / 2) {
          startPage(false);
          place(canvas, h);
          return;
        }

        // taller than a page: start it on a fresh page when less than half of this one is left, so its first group
        // of columns fits whole and the break can fall between two groups
        if (h > contentRoom && y > top && room < contentRoom / 2) startPage(false);

        // split into page-high slices, cutting only on a line without text (between cards, or through the empty part of a card)
        const pxPerMm = canvas.width / contentW;
        const ctx = canvas.getContext("2d")!;
        for (let offset = 0; offset < canvas.height;) {
          const available = Math.floor((bottom - y) * pxPerMm);
          const rest = canvas.height - offset;
          let end = rest <= available ? canvas.height : findCut(ctx, canvas.width, offset, offset + available, layouts[i], canvas.height);
          if (end === null) {
            // no clean line on what is left of this page: try again on a fresh page, or cut hard as a last resort
            if (y > top) {
              startPage(false);
              continue;
            }
            end = offset + available;
          }
          const sliceH = end - offset;
          const slice = document.createElement("canvas");
          slice.width = canvas.width;
          slice.height = sliceH;
          slice.getContext("2d")!.drawImage(canvas, 0, offset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
          pdf.addImage(jpeg(slice), "JPEG", MARGIN, y, contentW, sliceH / pxPerMm);
          y += sliceH / pxPerMm + 3;
          offset = end;
          if (offset < canvas.height) startPage(false);
        }
      });

      // page numbers
      const pages = pdf.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        pdf.setPage(p);
        pdf.setFontSize(8);
        pdf.setTextColor("#6B7280");
        pdf.text(`${p} / ${pages}`, PAGE_W - MARGIN, PAGE_H - MARGIN + 2, { align: "right" });
      }

      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      pdf.save(`gartenlux-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error("PDF maken mislukt:", err);
      setError("De PDF kon niet worden gemaakt. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={download}
        disabled={busy || pageLoading}
        title="Download deze pagina als PDF"
        className={`flex h-8 items-center gap-1.5 px-3 text-sm font-medium text-gray-500 hover:text-gray-900 ${HEADER_BUTTON} ${pageLoading ? HEADER_BUTTON_LOADING : busy ? "cursor-wait opacity-70" : ""
          }`}
      >
        {busy ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-[#E8B84A]" aria-hidden="true" />
        ) : (
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14v2.5h12V14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {busy ? "PDF maken…" : "PDF"}
      </button>
      {error && <p className="absolute right-0 top-9 w-56 rounded bg-[var(--status-bad)]/15 px-2 py-1 text-xs text-[var(--status-bad)]">{error}</p>}
    </div>
  );
}

/** Where in a block a page break may and may not go, in CSS px from the top of the block. */
type BlockLayout = {
  height: number;
  /** Only a section title (no cards): it goes to the next page together with what follows. */
  headingOnly: boolean;
  /** Cards: a break through a card is the last resort. */
  cards: [number, number][];
  /** A title or column header plus the start of what is under it: never broken apart. */
  keep: [number, number][];
};

const CARD_SELECTOR = ".border-card-border, .border-dashed";
/** How much of what follows a header stays with it: about one card. */
const KEEP_AFTER_HEADER = 110;

function layoutOf(el: HTMLElement): BlockLayout {
  const top = el.getBoundingClientRect().top;
  const span = (r: DOMRect): [number, number] => [r.top - top, r.bottom - top];
  const cards = Array.from(el.querySelectorAll<HTMLElement>(CARD_SELECTOR)).map((c) => span(c.getBoundingClientRect()));
  // section titles (h2) and column headers (h3, e.g. "DUITSLAND", "META") with the row they sit in
  const keep = Array.from(el.querySelectorAll<HTMLElement>("h2, h3"))
    .filter((h) => !h.closest(CARD_SELECTOR)) // a title inside a card is already protected by the card
    .map((h) => {
      const [t, b] = span((h.parentElement ?? h).getBoundingClientRect());
      return [t, b + KEEP_AFTER_HEADER] as [number, number];
    });
  return {
    height: el.getBoundingClientRect().height,
    headingOnly: !!el.querySelector("h2") && cards.length === 0 && el.offsetHeight < 140,
    cards,
    keep,
  };
}

/**
 * Finds the best pixel row between `from` and `to` for a page break:
 * - never through text, icons or badges (a band of rows with only light pixels),
 * - never between a title or column header and what is under it,
 * - preferably between cards: the fewer cards it goes through, the better; then the lowest such row.
 * Searches the lower 60% of the range, so a page is at least 40% full. Returns null when there is no such row.
 */
function findCut(
  ctx: CanvasRenderingContext2D,
  width: number,
  from: number,
  to: number,
  layout: BlockLayout,
  canvasHeight: number
): number | null {
  const searchFrom = Math.max(from + 1, Math.floor(to - (to - from) * 0.6));
  const rows = to - searchFrom;
  if (rows <= 0) return null;
  const toPx = canvasHeight / (layout.height || canvasHeight); // CSS px → canvas px
  const cards = layout.cards.map(([t, b]) => [t * toPx, b * toPx]);
  const keep = layout.keep.map(([t, b]) => [t * toPx, b * toPx]);

  const data = ctx.getImageData(0, searchFrom, width, rows).data;
  const LIGHT = 190; // card borders (#cbd5e1) are lighter than this, text and icons are darker
  const inkFree: boolean[] = [];
  for (let r = 0; r < rows; r++) {
    let ok = true;
    for (let x = 0, p = r * width * 4; x < width && ok; x++, p += 4) {
      ok = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2] >= LIGHT;
    }
    inkFree.push(ok);
  }

  const BAND = 4; // 2 px of space above and below the cut (at pixelRatio 2)
  let best: { row: number; score: number } | null = null;
  for (let r = BAND; r < rows - BAND; r++) {
    let ok = true;
    for (let j = r - BAND; j <= r + BAND && ok; j++) ok = inkFree[j];
    if (!ok) continue;
    const y = searchFrom + r;
    if (keep.some(([t, b]) => y > t && y < b)) continue;
    // cards crossed count most; a break just above a title or column header (between two groups) is the best of all
    const crossed = cards.filter(([t, b]) => y > t + 2 && y < b - 2).length;
    const beforeHeader = keep.some(([t]) => t - y >= 0 && t - y < 80 * toPx);
    const score = crossed * 2 + (beforeHeader ? 0 : 1);
    if (!best || score < best.score || (score === best.score && r > best.row)) best = { row: r, score };
  }
  return best ? searchFrom + best.row : null;
}