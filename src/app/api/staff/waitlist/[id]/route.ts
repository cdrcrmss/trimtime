// DELETE /api/staff/waitlist/:id: take someone off the waitlist.
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { update } from "@/lib/store";

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/staff/waitlist/[id]">) {
  return respond(async () => {
    await requireUser();
    await update("waitlist", (await ctx.params).id, { status: "removed" });
    return { ok: true };
  });
}
