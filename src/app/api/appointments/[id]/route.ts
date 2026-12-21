// PATCH /api/appointments/:id with { status } or { deposit: "paid" }: staff updates an appointment.
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { markDepositPaid, setAppointmentStatus } from "@/lib/booking";
import { respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";
import type { AppointmentStatus } from "@/lib/types";

const ALLOWED: AppointmentStatus[] = ["confirmed", "cancelled", "completed", "no_show"];

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/appointments/[id]">) {
  return respond(async () => {
    await requireUser();
    const { id } = await ctx.params;
    const body = await request.json();
    if (body.deposit === "paid") {
      await markDepositPaid(id);
      return { offersSent: 0 };
    }
    if (!ALLOWED.includes(body.status)) throw new InputError("Unknown status.");
    return { offersSent: await setAppointmentStatus(id, body.status) };
  });
}
