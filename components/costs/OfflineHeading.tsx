import SectionHeading from "@/components/ui/SectionHeading";
import OfflineTotaal from "@/components/costs/OfflineTotaal";
import EuroIcon from "@/components/icons/EuroIcon";
import type { Period } from "@/lib/dates";
import { beschikbaarheid, getKostenData } from "@/lib/sheet/marketingkosten";

/** Kopbalk voor de offline kosten: normaal met totaal, of grijs als er geen data is. */
export default async function OfflineHeading({ start, end }: Period) {
    const data = await getKostenData();
    const b = beschikbaarheid(data, start, end);

    return (
        <SectionHeading
            title="Offline & overige kosten"
            subtitle="Uit het kostenoverzicht · alleen per volledige maand"
            icon={<EuroIcon />}
            accent="#E8B84A"
            unavailable={b.ok ? undefined : b.reden}
            aside={b.ok ? <OfflineTotaal start={start} end={end} /> : undefined}
        />
    );
}