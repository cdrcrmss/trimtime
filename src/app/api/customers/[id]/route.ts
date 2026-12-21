// One customer. GET: details and history. PATCH: notes, name, redeem a reward.
// DELETE (owner only): erase all their data (Data Privacy Act right to erasure).
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { eraseCustomer, getCustomer, updateCustomer } from "@/lib/customers";
import { respond } from "@/lib/http";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/customers/[id]">) {
  return respond(async () => {
    await requireUser();
    return getCustomer((await ctx.params).id);
  });
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/customers/[id]">) {
  return respond(async () => {
    await requireUser();
    return { customer: await updateCustomer((await ctx.params).id, await request.json()) };
  });
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/customers/[id]">) {
  return respond(async () => {
    await requireUser(["owner"]);
    await eraseCustomer((await ctx.params).id);
    return { ok: true };
  });
}
