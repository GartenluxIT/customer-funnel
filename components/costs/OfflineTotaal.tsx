import type { Period } from "@/lib/dates";
import { beschikbaarheid, getKostenData, kostenIn, offline, som } from "@/lib/marketingkosten";

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

/** Totaal van de offline kosten, voor rechts in een SectionHeading. */
export default async function OfflineTotaal({ start, end }: Period) {
    const data = await getKostenData();
    const b = beschikbaarheid(data, start, end);

    return (
        <>
            <p className="text-xs text-gray-500">Totaal offline</p>
            {b.ok ? (
                <>
                    <p className="text-xl font-semibold text-gray-900">{euro.format(som(kostenIn(data, b.maanden, offline)))}</p>
                    {b.onvolledig && <p className="text-xs text-amber-500">{b.onvolledig}</p>}
                </>
            ) : (
                <p className="text-base font-medium text-gray-500" title={b.reden}>
                    Niet beschikbaar
                </p>
            )}
        </>
    );
}
