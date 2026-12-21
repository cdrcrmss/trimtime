// GET /api/demo: the demo clock's current time.
// POST /api/demo with { action: "advance", minutes } or { action: "reset" }: demo controls.
import { advanceClock, now } from "@/lib/clock";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { runReminders } from "@/lib/reminders";
import { InputError } from "@/lib/schedule";
import { resetDemoData } from "@/lib/seed";
import { MINUTE } from "@/lib/time";

export async function GET() {
  return respond(async () => {
    await requireUser();
    return { now: (await now()).toISOString() };
  });
}

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser();
    const { action, minutes } = await request.json();
    if (action === "reset") {
      await resetDemoData();
      return { ok: true };
    }
    if (action === "advance" && Number.isFinite(minutes) && minutes > 0 && minutes <= 7 * 24 * 60) {
      await advanceClock(minutes * MINUTE);
      return runReminders();
    }
    throw new InputError("Unknown demo action.");
  });
}
