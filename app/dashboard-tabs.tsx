"use client";

import { usePathname, useSearchParams } from "next/navigation";
import DateRangePicker from "@/components/navigation/DateRangePicker";
import { resolvePeriods, toISO } from "@/lib/dates";
import TabLink from "@/components/navigation/TabLink";
import PdfButton from "@/components/navigation/PdfButton"; // nieuw

const tabs = [
  { label: "Dag", href: "/" },
  { label: "Week", href: "/week" },
  { label: "Maand", href: "/month" },
  { label: "Flex", href: "/flex" },
  { label: "Offline", href: "/offline" },
  { label: "HubSpot", href: "/hubspot" },
  { label: "Sales", href: "/sales" },
  { label: "Analytics", href: "/analytics" },
  { label: "Google Ads", href: "/google-ads" },
  { label: "Meta", href: "/meta" },
  // { label: "Microsoft", href: "/microsoft" },
  // { label: "ChatGPT", href: "/chatgpt" },
  { label: "Datakwaliteit", href: "/data-quality" },
];

const VASTE_PERIODE = ["/", "/week", "/month"];

export default function DashboardTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const activeTab = tabs.find((t) => t.href === pathname); // nieuw

  return (
    <nav aria-label="Dashboard" className="border-b border-white/10 bg-bar">
      <div className="mx-auto flex h-14 max-w-[1800px] items-center justify-between gap-4 px-4 lg:px-8">
        <ul className="flex h-full min-w-0 flex-1 items-stretch gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = pathname === tab.href;
            return (
              <li key={tab.href}>
                <TabLink
                  href={query ? `${tab.href}?${query}` : tab.href}
                  current={isActive}
                  className={`flex h-full items-center border-b-2 px-4 text-sm font-medium transition-colors ${isActive ? "border-[#E8B84A] text-white" : "border-transparent text-gray-400 hover:text-white"
                    }`}
                >
                  {tab.label}
                </TabLink>
              </li>
            );
          })}
        </ul>

        {/* rechts: de periode en de PDF-knop */}
        <div className="flex h-full shrink-0 items-center justify-end gap-4">
          {pathname === "/day" && <span className="text-sm text-gray-400">Gisteren</span>}
          {pathname === "/week" && <span className="text-sm text-gray-400">Laatste 7 dagen t/m gisteren</span>}
          {pathname === "/month" && <span className="text-sm text-gray-400">Vorige maand</span>}
          {!VASTE_PERIODE.includes(pathname) && <PeriodPicker searchParams={searchParams} />}
          <PdfButton title={activeTab?.label ?? "Dashboard"} /> {/* nieuw */}
        </div>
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