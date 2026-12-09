import { addDays } from "@/lib/dates";

function toMetaDate(d: Date) {
    return d.toISOString().slice(0, 10); // 2026-11-18
}

function earliestMetaDate(now = new Date()) {
    const targetMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 37, 1));
    const lastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate();
    const grens = new Date(Date.UTC(
        targetMonth.getUTCFullYear(),
        targetMonth.getUTCMonth(),
        Math.min(now.getUTCDate(), lastDay),
    ));
    return addDays(grens, 1); // één dag marge
}
type MetaAction = {
    action_type?: string;
    value?: string | number;
};

type MetaInsight = {
    country?: string;
    spend?: string | number;
    impressions?: string | number;
    clicks?: string | number;
    ctr?: string | number;
    cpc?: string | number;
    cpm?: string | number;
    actions?: MetaAction[];
    cost_per_action_type?: MetaAction[];
};

type MetaInsightsResponse = {
    data: MetaInsight[];
};

export async function getMetaDATA(start: Date, end: Date) { // "2026-11-01"
    const since = toMetaDate(start);
    const until = toMetaDate(end);
    const params = new URLSearchParams({
        fields: "spend,impressions,clicks,ctr,cpc,cpm,actions,cost_per_action_type,action_values,purchase_roas",
        breakdowns: "country",
        time_range: JSON.stringify({ since, until }),
        access_token: process.env.META_TOKEN!,
    });
    const url = `https://graph.facebook.com/${process.env.META_API_VERSION}/act_${process.env.META_AD_ACCOUNT_ID}/insights?${params}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Meta fout (${since} t/m ${until}): ${res.status} ${await res.text()}`);
    const data: MetaInsightsResponse = await res.json();
    return data;
}

export type MetaMetrics = {
    spend: number;
    impressions: number;
    clicks: number;
    ctr: number;
    cpc: number;
    cpm: number;
    leads: number;
    cpl: number;
    conversieratio: number;
};

function action(list: MetaAction[] | undefined, type: string) {
    return Number(list?.find((a) => a.action_type === type)?.value ?? 0);
}

function toMetrics(row: MetaInsight): MetaMetrics {
    const clicks = Number(row.clicks ?? 0);
    const leads = action(row.actions, "lead");
    const linkClicks = action(row.actions, "link_click");

    return {
        spend: Number(row.spend ?? 0),
        impressions: Number(row.impressions ?? 0),
        clicks,
        ctr: Number(row.ctr ?? 0),
        cpc: Number(row.cpc ?? 0),
        cpm: Number(row.cpm ?? 0),
        leads,
        cpl: action(row.cost_per_action_type, "lead"),
        conversieratio: linkClicks ? (leads / linkClicks) * 100 : 0,
    };
}

const EMPTY = toMetrics({});

export async function getMetaPerCountry(start: Date, end: Date) {

    const earliest = earliestMetaDate();
    if (end < earliest) {
        return { NL: EMPTY, DE: EMPTY, BE: EMPTY, onbekend: EMPTY };
    }

    const res = await getMetaDATA(start < earliest ? earliest : start, end);
    const perLand: Record<string, MetaMetrics> = {};
    for (const row of res.data) {
        if (row.country) perLand[row.country] = toMetrics(row);
    }
    return {
        NL: perLand.NL ?? EMPTY,
        DE: perLand.DE ?? EMPTY,
        BE: perLand.BE ?? EMPTY,
        onbekend: perLand.unknown ?? EMPTY,
    };
}

export const landen = [
    { code: "DE", naam: "Duitsland" },
    { code: "NL", naam: "Nederland" },
    { code: "BE", naam: "België" },
    { code: "onbekend", naam: "Onbekend" },
] as const;