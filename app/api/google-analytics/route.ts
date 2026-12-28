import { getAnalyticsPerCountry } from "@/lib/google/google-analytics";

export async function GET() {
    const data = await getAnalyticsPerCountry(new Date("2026-11-01"), new Date("2026-11-30"));
    return Response.json(data);
}

// import { JWT } from "google-auth-library";

// export async function GET() {
//     const email = process.env.GA_CLIENT_EMAIL;
//     const key = process.env.GA_PRIVATE_KEY?.replace(/\\n/g, "\n");

//     console.log("email:", email);
//     console.log("key begint goed:", key?.startsWith("-----BEGIN PRIVATE KEY-----"));
//     console.log("key regels:", key?.split("\n").length);

//     const auth = new JWT({ email, key, scopes: ["https://www.googleapis.com/auth/analytics.readonly"] });
//     await auth.authorize(); // gooit een duidelijke fout als de sleutel niet klopt
//     return Response.json({ ok: "inloggen werkt" });
// }