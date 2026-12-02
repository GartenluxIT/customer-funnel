// TODO: Implement meta data handling
export async function getMetaSpend(start?: string, end?: string) { // "2026-11-01"
    const params = new URLSearchParams({
        fields: "spend,impressions,clicks",
        time_range: JSON.stringify({ since: start, until: end }),
        access_token: process.env.META_TOKEN!,
    });
    const url = `https://graph.facebook.com/${process.env.META_API_VERSION}/act_${process.env.META_AD_ACCOUNT_ID}/insights?${params}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Meta fout: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return Number(data.data[0]?.spend ?? 0);
}