import http from "node:http";

const PORT = 3005;
const REDIRECT = `http://localhost:${PORT}/oauth2callback`;
const SCOPE = "https://ads.microsoft.com/msads.manage offline_access";
const BASIS = "https://login.microsoftonline.com/9245f121-e1c4-493f-83f6-bcfa56dca70b/oauth2/v2.0";

const url = new URL(`${BASIS}/authorize`);
url.search = new URLSearchParams({
    client_id: process.env.MSADS_CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT,
    response_mode: "query",
    scope: SCOPE,
    prompt: "select_account",
}).toString();

console.log("\nOpen deze URL in je browser:\n\n" + url + "\n");

http
    .createServer(async (req, res) => {
        const u = new URL(req.url, REDIRECT);
        if (u.pathname !== "/oauth2callback") return res.end();

        const code = u.searchParams.get("code");
        if (!code) {
            res.end("Geen toestemming: " + (u.searchParams.get("error_description") ?? u.searchParams.get("error")));
            process.exit(1);
        }

        const tokenRes = await fetch(`${BASIS}/token`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: process.env.MSADS_CLIENT_ID,
                client_secret: process.env.MSADS_CLIENT_SECRET,
                grant_type: "authorization_code",
                code,
                redirect_uri: REDIRECT,
                scope: SCOPE,
            }),
        });
        const tokens = await tokenRes.json();

        if (!tokens.refresh_token) {
            res.end("Mislukt, zie je terminal.");
            console.error(tokens);
            process.exit(1);
        }

        res.end("Klaar! Sluit dit tabblad en ga terug naar je terminal.");
        console.log("\nMSADS_REFRESH_TOKEN=" + tokens.refresh_token + "\n");
        process.exit(0);
    })
    .listen(PORT);