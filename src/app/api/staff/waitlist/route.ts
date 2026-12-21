// GET /api/staff/waitlist?branchId=cubao: everyone waiting from today onward.
import type { NextRequest } from "next/server";
import { branchFor, requireUser } from "@/lib/auth";
import { now } from "@/lib/clock";
import { respond } from "@/lib/http";
import { all } from "@/lib/store";
import { manilaDate } from "@/lib/time";

export async function GET(request: NextRequest) {
  return respond(async () => {
    const user = await requireUser();
    const branchId = await branchFor(user, request.nextUrl.searchParams.get("branchId"));
    const today = manilaDate(await now());
    const [entries, customers, services, barbers, offers] = await Promise.all([
      all("waitlist", { branch_id: branchId }),
      all("customers"),
      all("services"),
      all("barbers"),
      all("offers"),
    ]);
    const c = new Map(customers.map((x) => [x.id, x]));
    const s = new Map(services.map((x) => [x.id, x.name]));
    const b = new Map(barbers.map((x) => [x.id, x.name]));
    return {
      entries: entries
        .filter((w) => w.date >= today && w.status !== "removed")
        .sort((x, y) => x.date.localeCompare(y.date) || x.created_at.localeCompare(y.created_at))
        .map((w) => ({
          ...w,
          customer: { name: c.get(w.customer_id)?.name, code: c.get(w.customer_id)?.code, phone: c.get(w.customer_id)?.phone },
          service: s.get(w.service_id),
          barber: w.barber_id ? b.get(w.barber_id) : null,
          offers: offers.filter((o) => o.waitlist_id === w.id).length,
        })),
    };
  });
}
