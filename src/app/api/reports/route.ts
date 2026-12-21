// GET /api/reports?branchId=all: owner reports.
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { getReports } from "@/lib/reports";

export async function GET(request: NextRequest) {
  return respond(async () => {
    await requireUser(["owner"]);
    return getReports(request.nextUrl.searchParams.get("branchId") || "all");
  });
}
