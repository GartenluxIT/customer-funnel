import { addDays, toISO, todayUTC } from "@/lib/dates";

const API_VERSION = process.env.META_API_VERSION ?? "v23.0";

/**
 * Advertentieaccounts uit META_AD_ACCOUNTS, bijv. "1234567890,144747479364649".
 * Valt terug op het oude META_AD_ACCOUNT_ID als die nog gebruikt wordt.
 */
const ACCOUNTS = (process.env.META_AD_ACCOUNTS ?? process.env.META_AD_ACCOUNT_ID ?? "")
    .split(",")
    .map((id) => id.trim().replace(/^act_/, ""))
    .filter(Boolean);

/**
 * Campagnes waarvan de naam een van deze woorden bevat, tellen niet mee (bijv. vacatures).
 * Uit META_EXCLUDE_CAMPAIGNS, bijv. "Vacature,Stellenanzeige,Recruiting".
 */
const UITSLUITEN = (process.env.META_EXCLUDE_CAMPAIGNS ?? "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

export const landen = [
    { code: "DE", naam: "Duitsland" },
    { code: "NL", naam: "Nederland" },
    { code: "BE", naam: "België" },
    { code: "onbekend", naam: "Onbekend" },
] as const;

export type LandCode = (typeof landen)[number]["code"];

export type MetaMetrics = {
    spend: number;
    impressions: number;
    clicks: number;
    linkClicks: number;
    leads: number;
    ctr: number; // in procenten
    cpc: number;
    cpm: number;
    cpl: number;
    conversieratio: number; // leads / linkklikken, in procenten
};

type Totalen = Pick<MetaMetrics, "spend" | "impressions" | "clicks" | "linkClicks" | "leads">;

const NUL: Totalen = { spend: 0, impressions: 0, clicks: 0, linkClicks: 0, leads: 0 };

/** Afgeleide cijfers zelf berekenen, zodat ze ook kloppen als je accounts optelt. */
function metrics(t: Totalen): MetaMetrics {
    return {
        ...t,
        ctr: t.impressions ? (t.clicks / t.impressions) * 100 : 0,
        cpc: t.clicks ? t.spend / t.clicks : 0,
        cpm: t.impressions ? (t.spend / t.impressions) * 1000 : 0,
        cpl: t.leads ? t.spend / t.leads : 0,
        conversieratio: t.linkClicks ? (t.leads / t.linkClicks) * 100 : 0,
    };
}

const EMPTY = metrics(NUL);

function action(list: any[] | undefined, type: string) {
    return Number(list?.find((a) => a.action_type === type)?.value ?? 0);
}

/** Meta geeft insights maar ~37 maanden terug; één dag marge. */
function earliestMetaDate(now = new Date()) {
    const t = todayUTC(now);
    const doelMaand = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 37, 1));
    const laatsteDag = new Date(Date.UTC(doelMaand.getUTCFullYear(), doelMaand.getUTCMonth() + 1, 0)).getUTCDate();
    const grens = new Date(Date.UTC(doelMaand.getUTCFullYear(), doelMaand.getUTCMonth(), Math.min(t.getUTCDate(), laatsteDag)));
    return addDays(grens, 1);
}

/** Ruwe insights van één account, per land waar de advertenties zijn getoond. */
async function insightsPerLand(accountId: string, start: Date, end: Date) {
    const params = new URLSearchParams({
        fields: "spend,impressions,clicks,actions",
        level: "account",
        breakdowns: "country",
        time_range: JSON.stringify({ since: toISO(start), until: toISO(end) }),
        limit: "500",
        access_token: process.env.META_TOKEN!,
    });
    if (UITSLUITEN.length > 0) {
        params.set(
            "filtering",
            JSON.stringify(UITSLUITEN.map((woord) => ({ field: "campaign.name", operator: "NOT_CONTAIN", value: woord })))
        );
    }

    const res = await fetch(`https://graph.facebook.com/${API_VERSION}/act_${accountId}/insights?${params}`, {
        next: { revalidate: 3600 },
    });
    if (!res.ok) {
        const tekst = await res.text();
        if (tekst.includes('"error_subcode":1487534')) throw new TeVeelRijen();
        throw new Error(`Meta fout (account ${accountId}): ${res.status} ${tekst}`);
    }
    const data = await res.json();
    return (data.data ?? []) as any[];
}

/** Meta's "Too many rows": de periode is te lang voor één verzoek. */
class TeVeelRijen extends Error { }

const STUK_DAGEN = 90;

/** Haalt de insights op; is de periode te lang voor Meta, dan in stukken van 90 dagen. */
async function insightsPerLandInStukken(accountId: string, start: Date, end: Date) {
    try {
        return await insightsPerLand(accountId, start, end);
    } catch (err) {
        if (!(err instanceof TeVeelRijen)) throw err;
    }

    const rijen: any[] = [];
    for (let van = start; van <= end; van = addDays(van, STUK_DAGEN)) {
        const tot = addDays(van, STUK_DAGEN - 1);
        rijen.push(...(await insightsPerLand(accountId, van, tot < end ? tot : end)));
    }
    return rijen;
}

/** Cijfers per land, opgeteld over alle advertentieaccounts. */
export async function getMetaPerCountry(start: Date, end: Date): Promise<Record<LandCode, MetaMetrics>> {
    const leeg = { DE: EMPTY, NL: EMPTY, BE: EMPTY, onbekend: EMPTY };

    const earliest = earliestMetaDate();
    if (end < earliest) return leeg;
    const van = start < earliest ? earliest : start;

    const perAccount = await Promise.all(
        ACCOUNTS.map(async (id) => {
            try {
                return await insightsPerLandInStukken(id, van, end);
            } catch (err) {
                console.error(err);
                return [];
            }
        })
    );

    const totalen: Record<string, Totalen> = {};
    for (const row of perAccount.flat()) {
        const land: LandCode = row.country === "DE" || row.country === "NL" || row.country === "BE" ? row.country : "onbekend";
        const t = (totalen[land] ??= { ...NUL });
        t.spend += Number(row.spend ?? 0);
        t.impressions += Number(row.impressions ?? 0);
        t.clicks += Number(row.clicks ?? 0);
        t.linkClicks += action(row.actions, "link_click");
        t.leads += action(row.actions, "lead");
    }

    return {
        DE: totalen.DE ? metrics(totalen.DE) : EMPTY,
        NL: totalen.NL ? metrics(totalen.NL) : EMPTY,
        BE: totalen.BE ? metrics(totalen.BE) : EMPTY,
        onbekend: totalen.onbekend ? metrics(totalen.onbekend) : EMPTY,
    };
}