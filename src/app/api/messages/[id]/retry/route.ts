// POST /api/messages/:id/retry: send a failed message again.
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { retryMessage } from "@/lib/messaging";

export async function POST(_request: NextRequest, ctx: RouteContext<"/api/messages/[id]/retry">) {
  return respond(async () => {
    await requireUser();
    return { message: await retryMessage((await ctx.params).id) };
  });
}
