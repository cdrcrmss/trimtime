// The customer's "manage my booking" link (no account needed, the secret link is the key).
// GET: booking details, history and loyalty. POST { action }: confirm, cancel, reschedule, pay_deposit.
import type { NextRequest } from "next/server";
import { getManageView, manageAction } from "@/lib/booking";
import { respond } from "@/lib/http";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/manage/[token]">) {
  return respond(async () => getManageView((await ctx.params).token));
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/manage/[token]">) {
  return respond(async () => manageAction((await ctx.params).token, await request.json()));
}
