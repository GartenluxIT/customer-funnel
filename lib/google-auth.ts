import { JWT } from "google-auth-library";

function privateKey() {
    return (process.env.GA_PRIVATE_KEY ?? "")
        .trim()
        .replace(/^["']|["']$/g, "")
        .replace(/\\n/g, "\n");
}

/** Het service account (dashboard-analytics-vercel@...) met de gevraagde scopes. */
export function serviceAccount(scopes: string[]) {
    return new JWT({ email: process.env.GA_CLIENT_EMAIL, key: privateKey(), scopes });
}