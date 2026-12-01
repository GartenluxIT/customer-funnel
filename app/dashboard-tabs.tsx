"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { label: "Dashboard", href: "/" },
  { label: "HubSpot", href: "/hubspot" },
  { label: "Google", href: "/google" },
  { label: "Meta", href: "/meta" },
  { label: "Thinkwise", href: "/thinkwise" },
  { label: "Leads", href: "/leads" },
];

export default function DashboardTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="border-b border-gray-200">
      <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;

          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`block border-b-2 px-4 py-3 text-sm font-medium transition-colors ${isActive
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-600 hover:border-gray-300 hover:text-gray-900"
                  }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
