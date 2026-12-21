// GET /api/admin/:table: list branches, services, barbers, time_off or users.
// POST: add one (owner only).
import type { NextRequest } from "next/server";
import { ADMIN_TABLES, type AdminTable, createAdmin, listAdmin } from "@/lib/admin";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";

function tableOf(name: string): AdminTable {
  if (!(ADMIN_TABLES as readonly string[]).includes(name)) throw new InputError("Unknown table.");
  return name as AdminTable;
}

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/admin/[table]">) {
  return respond(async () => {
    const table = tableOf((await ctx.params).table);
    await requireUser(table === "users" ? ["owner"] : undefined); // staff may read services, barbers, etc.
    return { rows: await listAdmin(table) };
  });
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/admin/[table]">) {
  return respond(async () => {
    await requireUser(["owner"]);
    return { row: await createAdmin(tableOf((await ctx.params).table), await request.json()) };
  });
}
