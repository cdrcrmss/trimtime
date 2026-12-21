// PATCH /api/admin/:table/:id: edit one row. DELETE: remove a day off. Owner only.
import type { NextRequest } from "next/server";
import { ADMIN_TABLES, type AdminTable, deleteAdmin, updateAdmin } from "@/lib/admin";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";

function tableOf(name: string): AdminTable {
  if (!(ADMIN_TABLES as readonly string[]).includes(name)) throw new InputError("Unknown table.");
  return name as AdminTable;
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/[table]/[id]">) {
  return respond(async () => {
    const user = await requireUser(["owner"]);
    const { table, id } = await ctx.params;
    return { row: await updateAdmin(tableOf(table), id, await request.json(), user.id) };
  });
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/admin/[table]/[id]">) {
  return respond(async () => {
    await requireUser(["owner"]);
    const { table, id } = await ctx.params;
    await deleteAdmin(tableOf(table), id);
    return { ok: true };
  });
}
