// GET /api/staff/schedule?date=2026-12-10&view=day|week&branchId=cubao: the calendar.
import type { NextRequest } from "next/server";
import { branchFor, requireUser } from "@/lib/auth";
import { now } from "@/lib/clock";
import { getSchedule } from "@/lib/dashboard";
import { respond } from "@/lib/http";
import { manilaDate } from "@/lib/time";

export async function GET(request: NextRequest) {
  return respond(async () => {
    const user = await requireUser();
    const q = request.nextUrl.searchParams;
    return getSchedule({
      date: q.get("date") || manilaDate(await now()),
      view: q.get("view") === "week" ? "week" : "day",
      branchId: await branchFor(user, q.get("branchId")),
    });
  });
}
