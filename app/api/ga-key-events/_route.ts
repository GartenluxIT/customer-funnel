import { listKeyEvents } from "@/lib/google/google-analytics";

export async function GET() {
    return Response.json(await listKeyEvents());
}