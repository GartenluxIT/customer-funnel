"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import DateRangePicker from "@/components/DateRangePicker";
import { resolvePeriods, toISO } from "@/lib/dates"

const tabs = [
  { label: "Dashboard", href: "/" },
  { label: "HubSpot", href: "/hubspot" },
  { label: "Google", href: "/google" },
  { label: "Meta", href: "/meta" },
  { label: "Thinkwise", href: "/thinkwise" },
  { label: "To Do", href: "/todo" },
];

export default function DashboardTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <nav aria-label="Dashboard" className="border-0 border-gray-200">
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
                    ? "border-green-600 text-green-700"
                    : "border-transparent text-gray-600 hover:border-gray-300 hover:text-white-200"
                    }`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="m-2">
          <PeriodPicker searchParams={searchParams} />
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