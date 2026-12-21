// POST /api/staff/bookings: staff enters a walk-in or phone-in booking.
import { requireUser } from "@/lib/auth";
import { createStaffBooking } from "@/lib/booking";
import { respond } from "@/lib/http";

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser();
    return { appointment: await createStaffBooking(await request.json()) };
  });
}
