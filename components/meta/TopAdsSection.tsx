import { Suspense } from "react";
import { MIN_LEADS, MIN_SPEND, getTopAds, type AdSort } from "@/lib/meta/meta-ads";
import { formatEuro } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import SiteTabs from "@/components/navigation/SiteTabs";
import AdCard from "@/components/meta/AdCard";

const SORTS: { key: AdSort; naam: string; explain: string }[] = [
    { key: "cpl", naam: "Laagste kosten per lead", explain: `minstens ${formatEuro(MIN_SPEND)} uitgegeven en ${MIN_LEADS} leads` },
    { key: "leads", naam: "Meeste leads", explain: `minstens ${formatEuro(MIN_SPEND)} uitgegeven` },
    { key: "ctr", naam: "Hoogste linkklikratio", explain: "minstens 1.000 vertoningen" },
    { key: "worst", naam: "Hoogste kosten per lead", explain: `waar geld weglekt; minstens ${formatEuro(MIN_SPEND)} uitgegeven` },
];

export function parseAdSort(value: string | string[] | undefined): AdSort {
    const v = Array.isArray(value) ? value[0] : value;
    return SORTS.some((s) => s.key === v) ? (v as AdSort) : "cpl";
}

async function Ads({ start, end, sort }: { start: Date; end: Date; sort: AdSort }) {
    let result;
    try {
        result = await getTopAds(start, end, sort);
    } catch (err) {
        return <Notice tone="warning">De advertenties konden niet worden opgehaald: {(err as Error).message.slice(0, 160)}</Notice>;
    }
    if (result.ads.length === 0) {
        return <Notice>Geen advertenties met genoeg gegevens in deze periode. Kies een langere periode.</Notice>;
    }
    return (
        <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
                {result.ads.map((ad, i) => (
                    <AdCard key={ad.id} ad={ad} rank={i + 1} />
                ))}
            </div>
            <Notice className="mt-4">
                {result.ads.length} van {result.total} advertenties met uitgaven in deze periode. Kosten en leads volgens Meta; land is
                waar de advertentie het meest werd getoond. &quot;Bekijk advertentie&quot; opent de advertentie zoals Meta hem toont.
            </Notice>
        </>
    );
}

/** The ads that do best (or worst) in the period, with a preview, as cards. */
export default function TopAdsSection({
    start,
    end,
    sort,
    params,
}: {
    start: Date;
    end: Date;
    sort: AdSort;
    /** The page's URL parameters, so switching the ranking keeps the period. */
    params: Record<string, string | string[] | undefined>;
}) {
    const current = SORTS.find((s) => s.key === sort)!;
    return (
        <section>
            <SectionHeading title="Advertenties" subtitle={`${current.naam} (${current.explain})`} />
            <SiteTabs label="Rangschikken op" param="ads" value={sort} params={params} options={SORTS} />
            <div className="mt-6">
                <Suspense key={sort} fallback={<Notice>Advertenties ophalen bij Meta…</Notice>}>
                    <Ads start={start} end={end} sort={sort} />
                </Suspense>
            </div>
        </section>
    );
}