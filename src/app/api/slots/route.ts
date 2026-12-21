// GET /api/slots?branchId=cubao&date=2026-12-10&serviceId=haircut&barberId=any: open times for that day.
import type { NextRequest } from "next/server";
import { now } from "@/lib/clock";
import { respond } from "@/lib/http";
import { availableSlots, getService } from "@/lib/schedule";

export async function GET(request: NextRequest) {
  return respond(async () => {
    const q = request.nextUrl.searchParams;
    const service = await getService(q.get("serviceId") ?? "");
    const slots = await availableSlots(q.get("date") ?? "", service, q.get("branchId") ?? "", q.get("barberId") ?? "any", await now());
    return { slots };
  });
}
