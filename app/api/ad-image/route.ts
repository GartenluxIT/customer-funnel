/**
 * Passes an ad image from Meta's or Google's servers through our own domain.
 * Why: the PDF button copies images into the PDF, and the browser only allows that for images from our own domain.
 * Only the image hosts of Meta, Google Ads and YouTube are allowed, so this cannot be used to fetch anything else.
 */
const ALLOWED = [
    /(^|\.)fbcdn\.net$/,
    /(^|\.)facebook\.com$/,
    /(^|\.)googlesyndication\.com$/,
    /(^|\.)googleusercontent\.com$/,
    /(^|\.)ytimg\.com$/,
    /^img\.youtube\.com$/,
];

export async function GET(request: Request) {
    const target = new URL(request.url).searchParams.get("url");
    let url: URL;
    try {
        url = new URL(target ?? "");
    } catch {
        return new Response("Ongeldige url", { status: 400 });
    }
    if (url.protocol !== "https:" || !ALLOWED.some((re) => re.test(url.hostname))) {
        return new Response("Niet toegestaan", { status: 400 });
    }

    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return new Response("Afbeelding niet gevonden", { status: 502 });
    return new Response(res.body, {
        headers: {
            "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg",
            "Cache-Control": "private, max-age=3600",
        },
    });
}