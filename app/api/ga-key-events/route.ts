import { listKeyEvents } from "@/lib/google-analytics";

export async function GET() {
    return Response.json(await listKeyEvents());
}