// GET /api/manage/:token/slots?date=...&barberId=any: times the booking can be moved to.
import type { NextRequest } from "next/server";
import { manageSlots } from "@/lib/booking";
import { respond } from "@/lib/http";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/manage/[token]/slots">) {
  return respond(async () => {
    const q = request.nextUrl.searchParams;
    return { slots: await manageSlots((await ctx.params).token, q.get("date") ?? "", q.get("barberId") ?? "any") };
  });
}
