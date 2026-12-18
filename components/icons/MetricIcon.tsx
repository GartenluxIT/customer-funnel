import { ICON_QUIET_DISC, ICON_QUIET_SYMBOL, ICON_STYLE } from "@/lib/styles";

export type MetricSoort =
    | "kosten"
    | "conversies"
    | "kostenPerConversie"
    | "conversieratio"
    | "klikken"
    | "impressies"
    | "ctr"
    | "cpc"
    // conversieacties
    | "afspraak"
    | "bellen"
    | "route"
    | "winkel"
    | "download"
    | "mail"
    | "formulier"
    | "klant"
    // kostenoverzicht
    | "offline"
    | "bureau"
    | "aandeel"
    // websiteanalyse
    | "sessie"
    | "nieuweGebruiker"
    | "engagement"
    | "tijd";

/** Vier kleurvlakken (linksboven, rechtsboven, linksonder, rechtsonder), net als je GoogleIcon. */
export const GOOGLE_KLEUREN = ["#F5B400", "#E5483B", "#2FA84F", "#3B7DE0"] as const;

/** Google Analytics: geel boven, oranje onder (de warme tinten van Analytics). */
export const ANALYTICS_KLEUREN = ["#F9AB00", "#F9AB00", "#E37400", "#E37400"] as const;

// muiswijzer, getekend vanaf (0,0); verplaatsen en schalen met transform
const WIJZER = "M0 0 L0 24 L6.5 18.5 L10.5 27 L14.5 25 L10.5 16.5 L18.5 16.5 Z";

/** Het symbool zelf. `rand` tekent een donkere omlijning eronder, zodat wit ook op geel leesbaar blijft. */
function Symbool({ soort, kleur, achter, rand = 0 }: { soort: MetricSoort; kleur: string; achter: string; rand?: number }) {
    const lijn = { fill: "none", stroke: kleur, strokeWidth: 4 + rand, strokeLinecap: "round", strokeLinejoin: "round" } as const;
    const vlak = { fill: kleur, stroke: kleur, strokeWidth: 1.5 + rand, strokeLinejoin: "round" } as const;
    const stip = (cx: number, cy: number, r: number) => <circle cx={cx} cy={cy} r={r + rand / 2} fill={kleur} />;

    switch (soort) {
        case "kosten":
            return (
                <g {...lijn}>
                    <path d="M44 20 A15.6 15.6 0 1 0 44 44" />
                    <path d="M13 28.5 H33" />
                    <path d="M13 35.5 H33" />
                </g>
            );
        case "conversies":
            return (
                <g>
                    <circle cx="32" cy="32" r="15" {...lijn} />
                    <circle cx="32" cy="32" r="7.5" {...lijn} />
                    {stip(32, 32, 2.8)}
                </g>
            );
        case "kostenPerConversie":
            return (
                <g>
                    <path d="M15 33 L33 15 H47 a2 2 0 0 1 2 2 V31 L31 49 Z" {...lijn} />
                    {rand === 0 && <circle cx="41.5" cy="22.5" r="3" fill={achter} />}
                </g>
            );
        case "conversieratio":
            return (
                <g>
                    <circle cx="22" cy="22" r="5.5" {...lijn} />
                    <circle cx="42" cy="42" r="5.5" {...lijn} />
                    <path d="M44 18 L20 46" {...lijn} />
                </g>
            );
        case "klikken":
            return <path d={WIJZER} transform="translate(23 17)" {...vlak} />;
        case "impressies":
            return (
                <g>
                    <path d="M11 32 C19 20 45 20 53 32 C45 44 19 44 11 32 Z" {...lijn} />
                    {stip(32, 32, 6)}
                </g>
            );
        case "ctr":
            return (
                <g>
                    <rect x="13" y="17" width="34" height="22" rx="4" {...lijn} />
                    <path d={WIJZER} transform="translate(33 29) scale(0.85)" {...vlak} />
                </g>
            );
        case "cpc":
            return (
                <g>
                    <path d={WIJZER} transform="translate(15 14) scale(0.9)" {...vlak} />
                    {stip(42, 41, 9.5)}
                    {rand === 0 && (
                        <g fill="none" stroke={achter} strokeWidth={2.4} strokeLinecap="round">
                            <path d="M45.5 36.5 A5.2 5.2 0 1 0 45.5 45.5" />
                            <path d="M36 39.6 H42.5" />
                            <path d="M36 42.6 H42.5" />
                        </g>
                    )}
                </g>
            );
        case "afspraak":
            return (
                <g {...lijn}>
                    <rect x="15" y="19" width="34" height="29" rx="4" />
                    <path d="M15 28 H49" />
                    <path d="M24 14 V22" />
                    <path d="M40 14 V22" />
                    <path d="M25 38 L30 43 L39 33" />
                </g>
            );
        case "bellen":
            return (
                <path
                    d="M19 15 H26 L30 24 L25 28 C27.5 33.5 30.5 36.5 36 39 L40 34 L49 38 V45 C49 47.2 47.2 49 45 49 C29 49 15 35 15 19 C15 16.8 16.8 15 19 15 Z"
                    {...vlak}
                />
            );
        case "route":
            return (
                <g>
                    <path d="M32 51 C32 51 18 37 18 27 A14 14 0 0 1 46 27 C46 37 32 51 32 51 Z" {...lijn} />
                    {stip(32, 27, 4.5)}
                </g>
            );
        case "winkel":
            return (
                <g {...lijn}>
                    <path d="M14 26 L18 16 H46 L50 26 Z" />
                    <path d="M18 26 V47 H46 V26" />
                    <path d="M28 47 V36 H36 V47" />
                </g>
            );
        case "download":
            return (
                <g {...lijn}>
                    <path d="M32 14 V37" />
                    <path d="M23 29 L32 38 L41 29" />
                    <path d="M17 41 V47 H47 V41" />
                </g>
            );
        case "mail":
            return (
                <g {...lijn}>
                    <rect x="13" y="19" width="38" height="27" rx="3" />
                    <path d="M15 22 L32 35 L49 22" />
                </g>
            );
        case "formulier":
            return (
                <g {...lijn}>
                    <path d="M20 13 H37 L45 21 V51 H20 Z" />
                    <path d="M26 30 H39" />
                    <path d="M26 37 H39" />
                    <path d="M26 44 H33" />
                </g>
            );
        case "klant":
            return (
                <g {...lijn}>
                    <circle cx="32" cy="24" r="7.5" />
                    <path d="M17 49 C17 40 23.5 35.5 32 35.5 C40.5 35.5 47 40 47 49" />
                </g>
            );
        case "offline":
            return (
                <g {...lijn}>
                    <path d="M14 17 H42 V47 H19 A5 5 0 0 1 14 42 Z" />
                    <path d="M42 26 H50 V42 A5 5 0 0 1 40 42" />
                    <path d="M20 25 H36" />
                    <path d="M20 32 H36" />
                    <path d="M20 39 H30" />
                </g>
            );
        case "bureau":
            return (
                <g {...lijn}>
                    <rect x="13" y="23" width="38" height="25" rx="4" />
                    <path d="M25 23 V19 A3 3 0 0 1 28 16 H36 A3 3 0 0 1 39 19 V23" />
                    <path d="M13 34 H51" />
                </g>
            );
        case "aandeel":
            return (
                <g>
                    <circle cx="32" cy="32" r="16" {...lijn} />
                    <path d="M32 32 V16 A16 16 0 0 1 47.2 37 Z" {...vlak} />
                </g>
            );
        case "sessie":
            return (
                <g>
                    <rect x="12" y="16" width="40" height="32" rx="4" {...lijn} />
                    <path d="M12 25 H52" {...lijn} />
                    {stip(18.5, 20.5, 1.6)}
                    {stip(24, 20.5, 1.6)}
                </g>
            );
        case "nieuweGebruiker":
            return (
                <g {...lijn}>
                    <circle cx="27" cy="24" r="7" />
                    <path d="M13 48 C13 40 19 35.5 27 35.5 C30.5 35.5 33.5 36.3 35.8 37.8" />
                    <path d="M45 31 V43" />
                    <path d="M39 37 H51" />
                </g>
            );
        case "engagement":
            return (
                <path
                    d="M32 47 C22 40 14 33 14 25.5 A8.5 8.5 0 0 1 32 21.5 A8.5 8.5 0 0 1 50 25.5 C50 33 42 40 32 47 Z"
                    {...lijn}
                />
            );
        case "tijd":
            return (
                <g {...lijn}>
                    <circle cx="32" cy="32" r="16" />
                    <path d="M32 22 V32 L39 36.5" />
                </g>
            );
    }
}

/** Trefwoorden in de naam van een conversieactie → passend icoon. Eerste match wint. */
const ACTIE_ICONEN: [RegExp, MetricSoort][] = [
    [/termin|afspraak|appointment|beratungstermin/i, "afspraak"],
    [/telefon|call|anruf|rufen|bellen|phone/i, "bellen"],
    [/direction|wegbeschreibung|route/i, "route"],
    [/store visit|filiale|showroom|winkel/i, "winkel"],
    [/brosch|brochure|download|herunterlad|katalog/i, "download"],
    [/mail/i, "mail"],
    [/kunde|customer|klant|kauf|purchase/i, "klant"],
    [/beratung|angebot|kontakt|formular|anfrage|offerte|form/i, "formulier"],
];

export function iconVoorActie(naam: string): MetricSoort {
    return ACTIE_ICONEN.find(([patroon]) => patroon.test(naam))?.[1] ?? "conversies";
}

/**
 * Icoon per soort cijfer. De achtergrond geeft het kanaal aan:
 * - `color`: één kleur (bijv. Meta-blauw)
 * - `colors`: vier kleurvlakken (bijv. GOOGLE_KLEUREN)
 */
export default function MetricIcon({
    soort,
    color = "#1A73E8",
    colors,
    symbolColor = "white",
}: {
    soort: MetricSoort;
    color?: string;
    colors?: readonly [string, string, string, string];
    symbolColor?: string;
}) {
    // quiet style (lib/styles.ts): one dark disc and a light symbol for every icon, no channel colours
    if (ICON_STYLE === "quiet") {
        return (
            <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
                <circle cx="32" cy="32" r="32" fill={ICON_QUIET_DISC} />
                <Symbool soort={soort} kleur={ICON_QUIET_SYMBOL} achter={ICON_QUIET_DISC} />
            </svg>
        );
    }

    // kleur voor gaten in het symbool (oog van het prijslabel, € op de munt)
    const achter = colors ? "#1F2937" : color;

    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            {colors ? (
                <g>
                    <path d="M32 32 V0 A32 32 0 0 0 0 32 Z" fill={colors[0]} />
                    <path d="M32 32 V0 A32 32 0 0 1 64 32 Z" fill={colors[1]} />
                    <path d="M32 32 H0 A32 32 0 0 0 32 64 Z" fill={colors[2]} />
                    <path d="M32 32 H64 A32 32 0 0 1 32 64 Z" fill={colors[3]} />
                </g>
            ) : (
                <circle cx="32" cy="32" r="32" fill={color} />
            )}

            {/* op vier kleuren: eerst een zachte donkere rand, dan het witte symbool erbovenop */}
            {colors && (
                <g opacity={0.45}>
                    <Symbool soort={soort} kleur="#111827" achter={achter} rand={3} />
                </g>
            )}
            <Symbool soort={soort} kleur={symbolColor} achter={achter} />
        </svg>
    );
}