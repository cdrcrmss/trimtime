// POST /api/bookings: a customer books online and gets a confirmation (or deposit request) message.
import { createBooking } from "@/lib/booking";
import { respond } from "@/lib/http";

export async function POST(request: Request) {
  return respond(async () => {
    const { appointment, depositRequired } = await createBooking(await request.json());
    return { customerId: appointment.customer_id, manageToken: appointment.manage_token, depositRequired };
  });
}
