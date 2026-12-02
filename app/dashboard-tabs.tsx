"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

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
          <DatePicker pathname={pathname} query={query} />
        </div>

      </div>
    </nav>
  );
}

function DatePicker({ pathname, query }: { pathname: string; query: string }) {
  const router = useRouter();
  const params = new URLSearchParams(query);
  const selectedStartDate = params.get("startDate");
  const selectedEndDate = params.get("endDate");
  const [isOpen, setIsOpen] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState("");
  const [draftEndDate, setDraftEndDate] = useState("");
  const [dateError, setDateError] = useState("");

  function openDialog() {
    setDraftStartDate(selectedStartDate ?? getToday());
    setDraftEndDate(selectedEndDate ?? "");
    setDateError("");
    setIsOpen(true);
  }

  function updateDate(startDate: string | null, endDate: string | null = null) {
    const nextParams = new URLSearchParams(query);
    nextParams.delete("date");
    if (startDate) {
      nextParams.set("startDate", startDate);
    } else {
      nextParams.delete("startDate");
    }
    if (endDate) nextParams.set("endDate", endDate);
    else nextParams.delete("endDate");

    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
    setIsOpen(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draftEndDate && draftEndDate < draftStartDate) {
      setDateError("De einddatum moet op of na de startdatum liggen.");
      return;
    }
    updateDate(draftStartDate, draftEndDate || null);
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-haspopup="dialog"
        className="shrink-0 rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-white-700 transition-colors bg-green-600 hover:bg-gray-50 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
      >
        {selectedStartDate
          ? `Periode: ${formatDate(selectedStartDate)} – ${selectedEndDate ? formatDate(selectedEndDate) : "nu"}`
          : "Datum kiezen"}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setIsOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="date-dialog-title"
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="date-dialog-title" className="text-lg font-semibold text-gray-900">
              Datumbereik selecteren
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Kies een startdatum en eventueel een einddatum. Zonder einddatum loopt de periode tot nu.
            </p>
            <form onSubmit={handleSubmit} className="mt-5">
              <label htmlFor="start-date" className="mb-2 block text-sm font-medium text-gray-700">
                Startdatum
              </label>
              <input
                id="start-date"
                type="date"
                required
                autoFocus
                max={getToday()}
                value={draftStartDate}
                onChange={(event) => {
                  setDraftStartDate(event.target.value);
                  setDateError("");
                }}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
              />
              <label htmlFor="end-date" className="mb-2 mt-4 block text-sm font-medium text-gray-700">
                Einddatum <span className="font-normal text-gray-500">(optioneel)</span>
              </label>
              <input
                id="end-date"
                type="date"
                min={draftStartDate}
                max={getToday()}
                value={draftEndDate}
                onChange={(event) => {
                  setDraftEndDate(event.target.value);
                  setDateError("");
                }}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
              />
              {dateError && (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {dateError}
                </p>
              )}
              <div className="mt-6 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => updateDate(null)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
                >
                  Alle datums
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
                  >
                    Annuleren
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Toepassen
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function getToday() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;

  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return date;
  }

  return parsedDate.toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
