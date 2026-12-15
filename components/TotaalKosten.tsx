import type { Period } from "@/lib/dates";
import { beschikbaarheid, getKostenData, kostenIn, nietViaApi, som } from "@/lib/marketingkosten";

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

/** Online kosten (uit de API's) + offline & overige kosten (uit de Sheet), voor rechts in een SectionHeading. */
export default async function TotaalKosten({ start, end, online }: Period & { online: number }) {
    const data = await getKostenData();
    const b = beschikbaarheid(data, start, end);
    const offlineEnOverig = b.ok ? som(kostenIn(data, b.maanden, nietViaApi)) : 0;

    return (
        <>
            <p className="text-xs text-gray-500">Totaal online + offline</p>
            <p className="text-xl font-semibold text-gray-900">{euro.format(online + offlineEnOverig)}</p>
            {!b.ok && (
                <p className="text-xs text-amber-500" title={b.reden}>
                    Alleen online · offline niet beschikbaar
                </p>
            )}
            {b.ok && b.onvolledig && <p className="text-xs text-amber-500">Offline: {b.onvolledig}</p>}
        </>
    );
}