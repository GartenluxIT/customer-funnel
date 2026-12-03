function toMetaDate(d: Date) {
    return d.toISOString().slice(0, 10); // 2026-11-18
}
export async function getMetaDATA(start: Date, end: Date) { // "2026-11-01"
    const params = new URLSearchParams({
        fields: "spend,impressions,clicks, ctr, cpc, cpm",
        time_range: JSON.stringify({ since: toMetaDate(start), until: toMetaDate(end) }),
        access_token: process.env.META_TOKEN!,
    });
    const url = `https://graph.facebook.com/${process.env.META_API_VERSION}/act_${process.env.META_AD_ACCOUNT_ID}/insights?${params}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Meta fout: ${res.status} ${await res.text()}`);
    const data = await res.json();
    // return Number(data.data[0]?.spend ?? 0);
    return data;
}