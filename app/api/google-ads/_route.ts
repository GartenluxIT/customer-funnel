
import { getGoogleAdsSpend } from "@/lib/google/google-ads";

export async function GET() {
    const kosten = await getGoogleAdsSpend((new Date("2026-11-01")), (new Date("2026-11-30")));
    return Response.json({ kosten });
}