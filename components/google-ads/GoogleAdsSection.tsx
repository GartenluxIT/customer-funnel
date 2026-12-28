import { Suspense } from "react";
import { MIN_CONVERSIONS, MIN_SPEND, getGoogleAds, rankGoogleAds, type GoogleAdSort } from "@/lib/google/google-ads-creatives";
import { formatEuro } from "@/lib/format";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import SiteTabs from "@/components/navigation/SiteTabs";
import GoogleAdCard from "@/components/google-ads/GoogleAdCard";

const SORTS: { key: GoogleAdSort; naam: string; explain: string }[] = [
    { key: "cpa", naam: "Laagste kosten per conversie", explain: `minstens ${formatEuro(MIN_SPEND)} kosten en ${MIN_CONVERSIONS} conversies` },
    { key: "conversions", naam: "Meeste conversies", explain: `minstens ${formatEuro(MIN_SPEND)} kosten` },
    { key: "ctr", naam: "Hoogste klikratio", explain: "minstens 1.000 vertoningen" },
    { key: "worst", naam: "Hoogste kosten per conversie", explain: `waar geld weglekt; minstens ${formatEuro(MIN_SPEND)} kosten` },
];

export function parseGoogleAdSort(value: string | string[] | undefined): GoogleAdSort {
    const v = Array.isArray(value) ? value[0] : value;
    return SORTS.some((s) => s.key === v) ? (v as GoogleAdSort) : "cpa";
}

async function Ads({ start, end, sort }: { start: Date; end: Date; sort: GoogleAdSort }) {
    const { ads, errors } = await getGoogleAds(start, end);
    const ranked = rankGoogleAds(ads, sort);
    return (
        <>
            {errors.map((e) => (
                <Notice key={e} tone="warning" className="mb-3">
                    Advertenties niet opgehaald: {e}
                </Notice>
            ))}
            {ranked.length === 0 ? (
                <Notice>Geen advertenties met genoeg gegevens in deze periode. Kies een langere periode.</Notice>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
                    {ranked.map((ad, i) => (
                        <GoogleAdCard key={`${ad.account}-${ad.id}`} ad={ad} rank={i + 1} />
                    ))}
                </div>
            )}
            <Notice className="mt-4">
                {ranked.length} van {ads.length} advertenties met vertoningen in deze periode. Zoekadvertenties tonen een voorbeeld als
                zoekresultaat; Google wisselt de koppen zelf, dus de echte advertentie kan een andere combinatie tonen. Performance
                Max-campagnes hebben geen losse advertenties en staan hier niet tussen. Conversies volgens Google Ads.
            </Notice>
        </>
    );
}

/** The Google ads that do best (or worst) in the period, with a preview, as cards. */
export default function GoogleAdsSection({
    start,
    end,
    sort,
    params,
}: {
    start: Date;
    end: Date;
    sort: GoogleAdSort;
    params: Record<string, string | string[] | undefined>;
}) {
    const current = SORTS.find((s) => s.key === sort)!;
    return (
        <section>
            <SectionHeading title="Advertenties" subtitle={`${current.naam} (${current.explain})`} />
            <SiteTabs label="Rangschikken op" param="ads" value={sort} params={params} options={SORTS} />
            <div className="mt-6">
                <Suspense key={sort} fallback={<Notice>Advertenties ophalen bij Google Ads…</Notice>}>
                    <Ads start={start} end={end} sort={sort} />
                </Suspense>
            </div>
        </section>
    );
}