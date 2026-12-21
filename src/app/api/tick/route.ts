// Sends any reminders that are due (feature 2).
// POST is called every few seconds by the open dashboard / phone pages.
// GET is called by the Vercel cron job (see vercel.json) with the CRON_SECRET.
import { respond } from "@/lib/http";
import { runReminders } from "@/lib/reminders";

export async function POST() {
  return respond(runReminders);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return respond(runReminders);
}
