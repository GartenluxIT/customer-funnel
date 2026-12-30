"use client";

import { usePathname, useSearchParams } from "next/navigation";
import DateRangePicker from "@/components/navigation/DateRangePicker";
import { resolvePeriods, standardComparisons, toISO } from "@/lib/dates";
import TabLink from "@/components/navigation/TabLink";
import PdfButton from "@/components/navigation/PdfButton";
import DataStatusButton from "@/components/navigation/DataStatusButton";
import FoldAllButton from "@/components/navigation/FoldAllButton";
import SourceLinesButton from "@/components/navigation/SourceLinesButton";

/**
 * Navigation in two levels. Top row: the five parts of the dashboard, in the order of the customer journey.
 * Second row: the pages of that part, only when it has more than one. The URLs of the pages stay the same.
 */
const SECTIONS = [
  { label: "Overzicht", pages: [{ label: "Overzicht", href: "/" }] },
  {
    label: "Kanalen",
    pages: [
      { label: "Meta", href: "/meta" },
      { label: "Google Ads", href: "/google-ads" },
      { label: "Microsoft", href: "/microsoft" },
      { label: "ChatGPT Ads", href: "/chatgpt" },
    ],
  },
  { label: "Website", pages: [{ label: "Analytics", href: "/analytics" }] },
  {
    label: "Leads & sales",
    pages: [
      { label: "HubSpot", href: "/hubspot" },
      { label: "Sales", href: "/sales" },
    ],
  },
  { label: "Kosten", pages: [{ label: "Offline", href: "/offline" }] },
];

/** Not a part of the journey but a check: a status button on the right instead of a tab. */
const DATA_QUALITY = { label: "Datakwaliteit", href: "/data-quality" };

/** Overzicht shows yesterday when the URL names no period, and has its own standard comparisons. */
const OVERVIEW = "/";

export default function DashboardTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const withQuery = (href: string) => (query ? `${href}?${query}` : href);

  const section = SECTIONS.find((s) => s.pages.some((p) => p.href === pathname));
  const page = section?.pages.find((p) => p.href === pathname);
  const onDataQuality = pathname === DATA_QUALITY.href;
  // PDF title: the page, with its part when that adds something ("Kanalen – Meta", "Website")
  const pdfTitle = onDataQuality
    ? DATA_QUALITY.label
    : section && page
      ? section.pages.length > 1
        ? `${section.label} – ${page.label}`
        : section.label
      : "Dashboard";

  return (
    // sticky: the parts, the period and the tools stay in view while scrolling
    <nav aria-label="Dashboard" className="sticky top-0 z-40 border-b border-white/10 bg-bar">
      {/* row 1: where am I — the parts of the dashboard; on the right the tools */}
      <div className="mx-auto flex h-14 max-w-[1800px] items-center justify-between gap-4 px-4 lg:px-8">
        <ul className="flex h-full min-w-0 flex-1 items-stretch gap-1 overflow-x-auto">
          {SECTIONS.map((s) => {
            const isActive = s === section;
            return (
              <li key={s.label}>
                <TabLink
                  href={withQuery(s.pages[0].href)}
                  current={isActive && s.pages.length === 1}
                  className={`flex h-full items-center whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-colors ${
                    isActive ? "border-[#E8B84A] text-white" : "border-transparent text-gray-400 hover:text-white"
                  }`}
                >
                  {s.label}
                </TabLink>
              </li>
            );
          })}
        </ul>

        <div className="flex h-full shrink-0 items-center justify-end gap-3">
          <DataStatusButton href={withQuery(DATA_QUALITY.href)} current={onDataQuality} />
          <SourceLinesButton />
          <FoldAllButton />
          <PdfButton title={pdfTitle} />
        </div>
      </div>

      {/* row 2: what am I looking at — the pages of this part (if there is a choice) and the period */}
      <div className="border-t border-white/5 bg-black/10">
        <div className="mx-auto flex h-12 max-w-[1800px] items-center justify-between gap-4 px-4 lg:px-8">
          <ul className="flex h-full min-w-0 flex-1 items-stretch gap-1 overflow-x-auto">
            {section &&
              section.pages.length > 1 &&
              section.pages.map((p) => {
                const isActive = p === page;
                return (
                  <li key={p.href}>
                    <TabLink
                      href={withQuery(p.href)}
                      current={isActive}
                      className={`flex h-full items-center whitespace-nowrap border-b-2 px-3 text-sm transition-colors ${
                        isActive ? "border-white/70 font-medium text-white" : "border-transparent text-gray-400 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </TabLink>
                  </li>
                );
              })}
          </ul>
          <div className="flex shrink-0 items-center">
            <PeriodPicker searchParams={searchParams} overview={pathname === OVERVIEW} />
          </div>
        </div>
      </div>
    </nav>
  );
}

function PeriodPicker({ searchParams, overview }: { searchParams: URLSearchParams; overview: boolean }) {
  const get = (k: string) => searchParams.get(k) ?? undefined;
  // must match app/page.tsx: the same default period and the same standard comparisons
  const { start, end, preset, compareMode, compare } = resolvePeriods(
    {
      startDate: get("startDate"),
      endDate: get("endDate"),
      preset: get("preset"),
      compare: get("compare"),
      compareStart: get("compareStart"),
      compareEnd: get("compareEnd"),
    },
    new Date(),
    overview ? "yesterday" : undefined,
  );
  const custom = compareMode === "custom" && compare;
  const standard = overview ? standardComparisons(preset) : null;

  return (
    <DateRangePicker
      start={toISO(start)}
      end={toISO(end)}
      preset={preset}
      compareMode={compareMode}
      compareStart={custom ? toISO(compare.start) : null}
      compareEnd={custom ? toISO(compare.end) : null}
      standard={standard?.map((c) => ({ label: c.label, start: toISO(c.start), end: toISO(c.end) })) ?? null}
    />
  );
}
