import PeriodCard from "@/components/PeriodCard";
import { PeriodParams, resolvePeriods } from "@/lib/dates";
import { connection } from "next/server";
import { Suspense } from "react";


export default function GooglePage({
    searchParams,
}: {
    searchParams: Promise<PeriodParams>;
}) {
    return (
        <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-8">Google ads laden...</main>}>
            <GoogleContent searchParams={searchParams} />
        </Suspense>
    );
}

async function GoogleContent({
    searchParams,
}: {
    searchParams: Promise<PeriodParams & { site?: string | string[] }>;
}) {
    await connection();

    const params = await searchParams;
    const { start, end, compare } = resolvePeriods(params);


    return (
        <main className="mx-auto w-full max-w-5xl bg-gray-100 px-6 py-8">

            <div className="mb-6 flex flex-col gap-4">
                <PeriodCard period={{ start, end }} compare={compare} />
            </div>

        </main>
    );
}