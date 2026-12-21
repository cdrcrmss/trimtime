// GET /api/export/appointments|customers|messages: download a CSV file (opens in Excel).
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { exportCsv } from "@/lib/exports";
import { respond } from "@/lib/http";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/export/[kind]">) {
  return respond(async () => {
    await requireUser(["owner"]);
    const { filename, body } = await exportCsv((await ctx.params).kind);
    return new Response(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"` },
    });
  });
}
