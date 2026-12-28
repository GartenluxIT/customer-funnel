import { cache } from "react";
import { serviceAccount } from "@/lib/google/google-auth";
import { parseKostenBlad, type KostenRegel, type OmzetRegel } from "@/lib/sheet/kostenParser";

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
export const getKostenData = cache(async (): Promise<KostenData> => {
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
});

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

/** "jan 2024 – okt 2026", of bij gaten "jan 2023 – dec 2023, nov 2026". */
export function periodeLabel(maanden: Maand[]) {
    const gesorteerd = [...maanden].sort((a, b) => volgnummer(a) - volgnummer(b));
    const reeksen: Maand[][] = [];
    for (const m of gesorteerd) {
        const laatste = reeksen.at(-1);
        if (laatste && volgnummer(m) === volgnummer(laatste.at(-1)!) + 1) laatste.push(m);
        else reeksen.push([m]);
    }
    return reeksen
        .map((r) => (r.length === 1 ? maandLabel(r[0]) : `${maandLabel(r[0])} – ${maandLabel(r.at(-1)!)}`))
        .join(", ");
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

/* ---------- beschikbaarheid ---------- */

export type Beschikbaarheid =
    | { ok: true; maanden: Maand[]; onvolledig?: string } // onvolledig: toelichting als niet de hele periode gedekt is
    | { ok: false; reden: string };

const eersteDag = (m: Maand) => new Date(Date.UTC(m.jaar, m.maand - 1, 1));
const laatsteDag = (m: Maand) => new Date(Date.UTC(m.jaar, m.maand, 0));

function heeftOmzet(data: KostenData, m: Maand) {
    return data.omzet.some((o) => o.jaar === m.jaar && o.maand === m.maand);
}

/** De eerste maand waarvoor kosten zijn ingevuld. */
export function eersteMaand(data: KostenData): Maand {
    const r = data.kosten.reduce((min, x) => (volgnummer(x) < volgnummer(min) ? x : min));
    return { jaar: r.jaar, maand: r.maand };
}

function bruikbaar(data: KostenData, maanden: Maand[], omzetNodig: boolean) {
    const van = volgnummer(eersteMaand(data));
    const tot = volgnummer(laatsteMaand(data));
    return maanden.filter((m) => volgnummer(m) >= van && volgnummer(m) <= tot && (!omzetNodig || heeftOmzet(data, m)));
}

/**
 * Kosten staan per maand in het overzicht. Telt de volledige maanden binnen de periode
 * waarvoor data is. Ontbreekt een deel, dan staat dat in `onvolledig`.
 */
export function beschikbaarheid(
    data: KostenData,
    start: Date,
    end: Date,
    { omzetNodig = false }: { omzetNodig?: boolean } = {}
): Beschikbaarheid {
    const alle = maandenInPeriode(start, end);
    const volledig = alle.filter((m) => eersteDag(m) >= start && laatsteDag(m) <= end);

    if (volledig.length === 0) {
        return { ok: false, reden: "Kosten zijn alleen per volledige maand beschikbaar" };
    }

    const maanden = bruikbaar(data, volledig, omzetNodig);
    if (maanden.length === 0 && volledig.every((m) => volgnummer(m) < volgnummer(eersteMaand(data)))) {
        return { ok: false, reden: `Het kostenoverzicht begint pas in ${maandLabel(eersteMaand(data))}` };
    }
    if (maanden.length === 0) {
        const wat = omzetNodig ? "Kosten of omzet" : "Kosten";
        return {
            ok: false,
            reden: `${wat} voor ${periodeLabel(volledig)} nog niet ingevuld (stand t/m ${maandLabel(laatsteMaand(data))})`,
        };
    }

    const isIn = (lijst: Maand[], m: Maand) => lijst.some((x) => volgnummer(x) === volgnummer(m));
    const deels = alle.filter((m) => !isIn(volledig, m)); // maanden die maar deels in de periode vallen
    const begin = volgnummer(eersteMaand(data));
    const zonderData = volledig.filter((m) => !isIn(maanden, m));
    const voorBegin = zonderData.filter((m) => volgnummer(m) < begin); // vóór het kostenoverzicht begint
    const nietIngevuld = zonderData.filter((m) => volgnummer(m) >= begin); // (nog) niet ingevuld

    const redenen = [
        ...(voorBegin.length ? [`kostenoverzicht begint pas in ${maandLabel(eersteMaand(data))}`] : []),
        ...(deels.length ? [`${deels.map(maandLabel).join(" en ")} valt maar deels in de periode`] : []),
        ...(nietIngevuld.length ? [`${periodeLabel(nietIngevuld)} nog niet ingevuld`] : []),
    ];
    return {
        ok: true,
        maanden,
        onvolledig: redenen.length ? `Alleen ${periodeLabel(maanden)} · ${redenen.join(" · ")}` : undefined,
    };
}

/**
 * Vergelijkt eerlijk: dezelfde maanden als de huidige periode, verschoven naar de
 * vergelijkingsperiode (bijv. jan–okt 2026 → jan–okt 2025).
 */
export function vergelijkBeschikbaarheid(
    data: KostenData,
    nu: Beschikbaarheid,
    start: Date,
    compareStart: Date,
    { omzetNodig = false }: { omzetNodig?: boolean } = {}
): Beschikbaarheid | null {
    if (!nu.ok) return null;
    const verschuiving =
        start.getUTCFullYear() * 12 + start.getUTCMonth() - (compareStart.getUTCFullYear() * 12 + compareStart.getUTCMonth());
    const doel = nu.maanden.map((m) => {
        const n = volgnummer(m) - verschuiving;
        return { jaar: Math.floor(n / 12), maand: (n % 12) + 1 };
    });
    const maanden = bruikbaar(data, doel, omzetNodig);
    if (maanden.length < doel.length) {
        return { ok: false, reden: `${periodeLabel(doel)} niet (volledig) beschikbaar` };
    }
    return { ok: true, maanden };
}