import { Suspense } from "react";
import { getLeads, getAllLeads } from "@/lib/hubspot";

export default function LeadsPage({
    searchParams,
}: {
    searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
    return (
        <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Leads laden...</main>}>
            <LeadsContent searchParams={searchParams} />
        </Suspense>
    );
}

async function LeadsContent({
    searchParams,
}: {
    searchParams: Promise<{ startDate?: string | string[]; endDate?: string | string[] }>;
}) {
    const { startDate, endDate } = await searchParams;
    if (Array.isArray(startDate) || Array.isArray(endDate)) {
        throw new Error("Start- en einddatum mogen elk maar één keer worden opgegeven.");
    }

    const allLeads = await getAllLeads(startDate, endDate);

    return (
        <main className="mx-auto w-full max-w-6xl px-6 py-8">
            <h1 className="text-2xl font-semibold">hoeveelheid Leads ({allLeads.length})</h1>
        </main>
    );
}