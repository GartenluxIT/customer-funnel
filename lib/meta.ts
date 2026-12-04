function toMetaDate(d: Date) {
    return d.toISOString().slice(0, 10); // 2026-11-18
}
export async function getMetaDATA(start: Date, end: Date) { // "2026-11-01"
    const params = new URLSearchParams({
        fields: "spend,impressions,clicks,ctr,cpc,cpm,actions,cost_per_action_type,action_values,purchase_roas",
        breakdowns: "country",
        time_range: JSON.stringify({ since: toMetaDate(start), until: toMetaDate(end) }),
        access_token: process.env.META_TOKEN!,
    });
    const url = `https://graph.facebook.com/${process.env.META_API_VERSION}/act_${process.env.META_AD_ACCOUNT_ID}/insights?${params}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Meta fout: ${res.status} ${await res.text()}`);
    const data = await res.json();
    // return Number(data.data[0]?.spend ?? 0);
    console.log("Meta data", data);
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

function action(list: any[] | undefined, type: string) {
    return Number(list?.find((a) => a.action_type === type)?.value ?? 0);
}

function toMetrics(row: any): MetaMetrics {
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
    const res = await getMetaDATA(start, end);
    const perLand: Record<string, MetaMetrics> = {};
    console.log("Meta data per country", res.data);
    for (const row of res.data) perLand[row.country] = toMetrics(row);
    return {
        NL: perLand.NL ?? EMPTY,
        DE: perLand.DE ?? EMPTY,
        BE: perLand.BE ?? EMPTY,
        onbekend: perLand.unknown ?? EMPTY,
    };
}