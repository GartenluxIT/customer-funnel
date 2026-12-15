import { serviceAccount } from "@/lib/google-auth";
import { parseKostenBlad, type KostenRegel, type OmzetRegel } from "@/lib/kostenParser";

export type { KostenRegel, OmzetRegel };

export type KostenData = {
    bijgewerkt: string | null; // uit de titel van de Sheet ("Stand 24-11-2026"), als die erin staat
    kosten: KostenRegel[];
    omzet: OmzetRegel[];
    onbekendeKanalen: string[]; // kanaalnamen die nog geen indeling hebben
};

const SHEET_ID = process.env.KOSTEN_SHEET_ID;
const TABBLAD = process.env.KOSTEN_SHEET_TAB ?? "Blad1";

const auth = serviceAccount(["https://www.googleapis.com/auth/spreadsheets.readonly"]);

async function sheetsGet(pad: string) {
    const { token } = await auth.getAccessToken();
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}${pad}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Google Sheets fout ${res.status}: ${await res.text()}`);
    return res.json();
}

/** Leest het kostenoverzicht uit de Google Sheet, in de opbouw van het originele Excel-bestand. */
export async function getKostenData(): Promise<KostenData> {
    if (!SHEET_ID) throw new Error("KOSTEN_SHEET_ID ontbreekt in de omgevingsvariabelen.");

    const [meta, waarden] = await Promise.all([
        sheetsGet("?fields=properties.title"),
        sheetsGet(`/values/${encodeURIComponent(TABBLAD)}?valueRenderOption=UNFORMATTED_VALUE`),
    ]);

    const { kosten, omzet, onbekendeKanalen } = parseKostenBlad(waarden.values ?? []);

    // "Marketingkosten 2024 -2026 Stand 24-11-2026" → 2026-11-24
    const stand = /(\d{1,2})-(\d{1,2})-(\d{4})/.exec(meta.properties?.title ?? "");
    const bijgewerkt = stand ? `${stand[3]}-${stand[2].padStart(2, "0")}-${stand[1].padStart(2, "0")}` : null;

    return { bijgewerkt, kosten, omzet, onbekendeKanalen };
}

/* ---------- maanden ---------- */

export type Maand = { jaar: number; maand: number };

const maandNaam = new Intl.DateTimeFormat("nl-NL", { month: "short", timeZone: "UTC" });

export function maandLabel({ jaar, maand }: Maand) {
    return `${maandNaam.format(new Date(Date.UTC(jaar, maand - 1, 1))).replace(".", "")} ${jaar}`;
}

const volgnummer = ({ jaar, maand }: Maand) => jaar * 12 + (maand - 1);

/** Alle kalendermaanden die (deels) in de periode vallen. */
export function maandenInPeriode(start: Date, end: Date): Maand[] {
    const maanden: Maand[] = [];
    for (let n = start.getUTCFullYear() * 12 + start.getUTCMonth(); n <= end.getUTCFullYear() * 12 + end.getUTCMonth(); n++) {
        maanden.push({ jaar: Math.floor(n / 12), maand: (n % 12) + 1 });
    }
    return maanden;
}

export function periodeLabel(maanden: Maand[]) {
    if (maanden.length === 0) return "";
    const eerste = maandLabel(maanden[0]);
    const laatste = maandLabel(maanden[maanden.length - 1]);
    return eerste === laatste ? eerste : `${eerste} – ${laatste}`;
}

/** De laatste maand waarvoor kosten zijn ingevuld. */
export function laatsteMaand(data: KostenData): Maand {
    const r = data.kosten.reduce((max, x) => (volgnummer(x) > volgnummer(max) ? x : max));
    return { jaar: r.jaar, maand: r.maand };
}

/** Maanden uit de lijst die na de laatst ingevulde maand liggen. */
export function maandenZonderData(data: KostenData, maanden: Maand[]) {
    const grens = volgnummer(laatsteMaand(data));
    return maanden.filter((m) => volgnummer(m) > grens);
}

/* ---------- filteren en optellen ---------- */

type Filter = (r: KostenRegel) => boolean;

const inMaanden = (maanden: Maand[]) => {
    const set = new Set(maanden.map(volgnummer));
    return (r: Maand) => set.has(volgnummer(r));
};

export function kostenIn(data: KostenData, maanden: Maand[], filter: Filter = () => true) {
    const binnen = inMaanden(maanden);
    return data.kosten.filter((r) => binnen(r) && filter(r));
}

export function omzetIn(data: KostenData, maanden: Maand[]) {
    const binnen = inMaanden(maanden);
    return data.omzet.filter(binnen);
}

export function som(regels: { bedrag: number }[]) {
    return regels.reduce((totaal, r) => totaal + r.bedrag, 0);
}

export function somPer(regels: KostenRegel[], sleutel: (r: KostenRegel) => string) {
    const uit: Record<string, number> = {};
    for (const r of regels) uit[sleutel(r)] = (uit[sleutel(r)] ?? 0) + r.bedrag;
    return uit;
}

export const offline: Filter = (r) => r.offline;
export const nietViaApi: Filter = (r) => !r.viaApi;
export const overig: Filter = (r) => !r.offline && !r.viaApi;
