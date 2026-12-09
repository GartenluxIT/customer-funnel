import http from "node:http";
import { OAuth2Client } from "google-auth-library";

const PORT = 3005;
const REDIRECT = `http://localhost:${PORT}/oauth2callback`;

const client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    REDIRECT
);

const url = client.generateAuthUrl({
    access_type: "offline", // nodig om een refresh token te krijgen
    prompt: "consent",      // dwingt een nieuw refresh token af
    scope: [
        "https://www.googleapis.com/auth/adwords",
        "https://www.googleapis.com/auth/analytics.readonly",
    ],
});

console.log("\nOpen deze URL in je browser:\n\n" + url + "\n");

http
    .createServer(async (req, res) => {
        const u = new URL(req.url, REDIRECT);
        if (u.pathname !== "/oauth2callback") return res.end();

        const code = u.searchParams.get("code");
        if (!code) {
            res.end("Geen toestemming ontvangen: " + u.searchParams.get("error"));
            process.exit(1);
        }

        const { tokens } = await client.getToken(code);
        res.end("Klaar! Sluit dit tabblad en ga terug naar je terminal.");

        console.log("Scopes:", tokens.scope);
        console.log("\nGOOGLE_REFRESH_TOKEN=" + tokens.refresh_token + "\n");
        process.exit(0);
    })
    .listen(PORT);