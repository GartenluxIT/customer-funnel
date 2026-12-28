// Zet het tabblad uit het originele Excel-bestand (blokken per jaar) om naar maandregels.
// Bewust zonder imports, zodat het los te testen is.

export type KostenRegel = {
    jaar: number;
    maand: number; // 1 t/m 12
    kanaal: string;
    categorie: string;
    offline: boolean;
    viaApi: boolean;
    bedrag: number;
};

export type OmzetRegel = { jaar: number; maand: number; bedrag: number };

export type Cel = string | number | boolean | null | undefined;

// trefwoord in de kanaalnaam → indeling. Volgorde telt: het eerste trefwoord dat past, wint.
const KANALEN: [string, string, string, boolean, boolean][] = [
    // trefwoord,        kanaal,                     categorie,               offline, viaApi
    ["meta", "Meta", "Online advertenties", false, true],
    ["facebook", "Meta", "Online advertenties", false, true],
    ["google", "Google Ads", "Online advertenties", false, true],
    ["microsoft", "Microsoft Ads", "Online advertenties", false, true],
    ["bing", "Microsoft Ads", "Online advertenties", false, true],
    ["pinterest", "Pinterest", "Online advertenties", false, false],
    ["zeitungen", "Deutsche Zeitungen", "Print", true, false],
    ["online zeitung", "Online Zeitung", "Online nieuwssites", false, false],
    ["lichtmasten", "Mastreclame", "Buitenreclame", true, false],
    ["mastreclame", "Mastreclame", "Buitenreclame", true, false],
    ["radio", "Radio", "Radio & tv", true, false],
    ["ah tv", "AH TV / Studio77", "Radio & tv", true, false],
    ["smart", "Smart / Dtch Digitals", "Bureau", false, false],
    ["marketing twins", "Marketing Twins", "Bureau", false, false],
    ["hubspot", "HubSpot & leadplatforms", "Tools & leadplatforms", false, false],
    ["videodrehs", "Videoproductie", "Productie", false, false],
    ["bewerberboost", "Bewerberboost", "Recruitment", false, false],
];

const MAANDEN: Record<string, number> = {
    januar: 1, januari: 1, january: 1, jan: 1,
    februar: 2, februari: 2, february: 2, feb: 2,
    märz: 3, maerz: 3, maart: 3, march: 3, mrt: 3,
    april: 4, apr: 4,
    mai: 5, mei: 5, may: 5,
    juni: 6, june: 6, jun: 6,
    juli: 7, july: 7, jul: 7,
    august: 8, augustus: 8, aug: 8,
    september: 9, sep: 9, sept: 9,
    oktober: 10, october: 10, okt: 10, oct: 10,
    november: 11, nov: 11,
    dezember: 12, december: 12, dez: 12, dec: 12,
};

const OVERSLAAN = ["summe", "totale", "totaal", "%"];

function tekst(c: Cel) {
    return typeof c === "string" ? c.trim() : "";
}

function getal(c: Cel): number | null {
    if (typeof c === "number") return c;
    if (typeof c === "string" && c.trim() !== "") {
        const n = Number(c.replace(/\./g, "").replace(",", ".")); // "1.234,56" → 1234.56
        return Number.isFinite(n) ? n : null;
    }
    return null;
}

export function parseKostenBlad(rijen: Cel[][]) {
    const kosten = new Map<string, KostenRegel>();
    const omzet: OmzetRegel[] = [];
    const onbekendeKanalen = new Set<string>();

    let jaar: number | null = null;
    let maandKolommen: { kolom: number; maand: number }[] = [];

    for (const rij of rijen) {
        const naam = tekst(rij[0]);
        if (!naam) continue;
        const laag = naam.toLowerCase();

        // begin van een nieuw jaarblok: "Bron 2026" met de maandnamen ernaast
        const blok = /^bron\s+(\d{4})/i.exec(naam);
        if (blok) {
            jaar = Number(blok[1]);
            maandKolommen = rij
                .map((c, kolom) => ({ kolom, maand: MAANDEN[tekst(c).toLowerCase()] }))
                .filter((x): x is { kolom: number; maand: number } => x.kolom > 0 && x.maand !== undefined);
            if (new Set(maandKolommen.map((m) => m.maand)).size !== 12) {
                throw new Error(`Blok ${jaar}: verwachtte 12 maandkolommen, vond er ${maandKolommen.length}. Is de opbouw van het bestand veranderd?`);
            }
            continue;
        }
        if (jaar === null) continue; // regels vóór het eerste blok

        if (laag.startsWith("omzet")) {
            for (const { kolom, maand } of maandKolommen) {
                const v = getal(rij[kolom]);
                if (v !== null) omzet.push({ jaar, maand, bedrag: v });
            }
            continue;
        }
        if (OVERSLAAN.some((w) => laag.startsWith(w))) continue;

        const match = KANALEN.find(([trefwoord]) => laag.includes(trefwoord));
        if (!match) onbekendeKanalen.add(naam);
        const [, kanaal, categorie, offline, viaApi] = match ?? ["", naam, "Overig (nieuw kanaal)", false, false];

        for (const { kolom, maand } of maandKolommen) {
            const v = getal(rij[kolom]);
            if (!v) continue;
            const sleutel = `${jaar}-${maand}-${kanaal}`;
            const bestaand = kosten.get(sleutel);
            if (bestaand) bestaand.bedrag += v;
            else kosten.set(sleutel, { jaar, maand, kanaal, categorie, offline, viaApi, bedrag: v });
        }
    }

    return { kosten: [...kosten.values()], omzet, onbekendeKanalen: [...onbekendeKanalen] };
}