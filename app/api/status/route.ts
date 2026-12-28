import { connection } from "next/server";
import { getDataStatus, type DataStatus } from "@/lib/metrics/status";

/**
 * The status for the Datakwaliteit button in the tab bar. The tab bar asks for it on every page,
 * so the answer is kept for 10 minutes per server instance instead of asking all sources each time.
 */
const KEEP_MS = 10 * 60_000;
let kept: { at: number; status: DataStatus } | null = null;

export async function GET() {
    await connection();
    if (!kept || Date.now() - kept.at > KEEP_MS) {
        kept = { at: Date.now(), status: await getDataStatus() };
    }
    return Response.json(kept.status, { headers: { "Cache-Control": "private, max-age=600" } });
}


