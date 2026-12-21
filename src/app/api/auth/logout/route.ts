// POST /api/auth/logout: signs out.
import { endSession } from "@/lib/auth";
import { respond } from "@/lib/http";

export async function POST() {
  return respond(async () => {
    await endSession();
    return { ok: true };
  });
}
