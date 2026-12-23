"use client";

import { useState } from "react";
import { HEADER_BUTTON } from "@/lib/styles";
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

/**
 * Downloads the current page as a PDF: the dashboard's layout, printed on white (light theme, see pdf-theme.css).
 * Each block of the page (period, summary, every section) is captured as an image and placed on A4 pages;
 * a block that does not fit starts on a new page, so cards are not cut in half.
 * The libraries load only on the first click.
 */
export default function PdfButton({ title }: { title: string }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function download() {
        const main = document.querySelector<HTMLElement>("main.dashboard-page");
        if (!main) return;
        setBusy(true);
        setError(null);

        try {
            const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
            const background = "#FFFFFF";
            const period = main.querySelector<HTMLElement>("[data-pdf-period]")?.innerText.replace(/\s+/g, " ").trim() ?? "";
            const made = new Date().toLocaleString("nl-NL", { dateStyle: "short", timeStyle: "short" });

            // capture at a fixed desktop width, in the light theme; both are undone in `finally`
            const previousWidth = main.style.width;
            main.style.width = `${CAPTURE_WIDTH}px`;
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
            try {
                for (const el of blocks) {
                    // a section title's top margin "collapses" out of its section: on the page it sits outside the block,
                    // in the image it would push the content down and cut off the bottom. flow-root keeps it inside.
                    const display = el.style.display;
                    if (getComputedStyle(el).display === "block") el.style.display = "flow-root";
                    try {
                        canvases.push(await toCanvas(el, { pixelRatio: 2, backgroundColor: background, cacheBust: true }));
                    } finally {
                        el.style.display = display;
                    }
                }
            } finally {
                main.style.width = previousWidth;
                document.documentElement.classList.remove("pdf-light");
            }

            const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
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

            canvases.forEach((canvas, i) => {
                const h = (canvas.height * contentW) / canvas.width; // height in mm at full content width
                const roomOnEmptyPage = bottom - top;

                // a short block (a section title) that would end up alone at the bottom goes to the next page with what follows
                const next = canvases[i + 1];
                const nextH = next ? (next.height * contentW) / next.width : 0;
                const isTitle = h < 25 && next;
                if (y > top && (y + h > bottom || (isTitle && y + h + Math.min(nextH, 40) > bottom))) startPage(false);

                if (h <= roomOnEmptyPage) {
                    pdf.addImage(canvas, "PNG", MARGIN, y, contentW, h);
                    y += h + 3;
                    return;
                }

                // taller than a page: cut it into page-high slices
                const pxPerMm = canvas.width / contentW;
                for (let offset = 0; offset < canvas.height;) {
                    const sliceH = Math.min((bottom - y) * pxPerMm, canvas.height - offset);
                    const slice = document.createElement("canvas");
                    slice.width = canvas.width;
                    slice.height = sliceH;
                    slice.getContext("2d")!.drawImage(canvas, 0, offset, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
                    pdf.addImage(slice, "PNG", MARGIN, y, contentW, sliceH / pxPerMm);
                    offset += sliceH;
                    y += sliceH / pxPerMm + 3;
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
                disabled={busy}
                title="Download deze pagina als PDF"
                className={`flex h-8 items-center gap-1.5 px-3 text-sm font-medium text-gray-500 hover:text-gray-900 disabled:cursor-wait disabled:opacity-70 ${HEADER_BUTTON}`}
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