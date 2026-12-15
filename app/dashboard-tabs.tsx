"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import DateRangePicker from "@/components/DateRangePicker";
import { resolvePeriods, toISO } from "@/lib/dates"

const tabs = [
  { label: "Dag", href: "/day" },
  { label: "Maand", href: "/monthly" },
  { label: "Flex", href: "/flex" },
  { label: "Offline", href: "/offline" },
  { label: "HubSpot", href: "/hubspot" },
  { label: "Analytics", href: "/analytics" },
  // { label: "Google Ads", href: "/google-ads" },
  { label: "Meta", href: "/meta" },
  // { label: "Microsoft", href: "/microsoft" },
  // { label: "ChatGPT", href: "/chatgpt" },
  // { label: "To Do", href: "/todo" },
];

const VASTE_PERIODE = ["/", "/monthly"];

export default function DashboardTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <nav aria-label="Dashboard" className="border-b border-gray-200 bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6">
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = pathname === tab.href;

            return (
              <li key={tab.href}>
                <Link
                  href={query ? `${tab.href}?${query}` : tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`block border-b-2 px-4 py-3 text-sm font-medium transition-colors ${isActive
                    ? "border-accent text-foreground"
                    : "border-transparent text-gray-600 hover:border-accent/60 hover:text-foreground"
                    }`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {!VASTE_PERIODE.includes(pathname) && (
          <div className="m-2">
            <PeriodPicker searchParams={searchParams} />
          </div>
        )}

      </div>
    </nav>
  );
}

function PeriodPicker({ searchParams }: { searchParams: URLSearchParams }) {
  const get = (k: string) => searchParams.get(k) ?? undefined;
  const { start, end, preset, compareMode, compare } = resolvePeriods({
    startDate: get("startDate"),
    endDate: get("endDate"),
    preset: get("preset"),
    compare: get("compare"),
    compareStart: get("compareStart"),
    compareEnd: get("compareEnd"),
  });
  const custom = compareMode === "custom" && compare;

  return (
    <DateRangePicker
      start={toISO(start)}
      end={toISO(end)}
      preset={preset}
      compareMode={compareMode}
      compareStart={custom ? toISO(compare.start) : null}
      compareEnd={custom ? toISO(compare.end) : null}
    />
  );
}