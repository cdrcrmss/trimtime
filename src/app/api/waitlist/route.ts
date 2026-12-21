// POST /api/waitlist: a customer joins the waitlist for a fully booked day.
import { joinWaitlist } from "@/lib/booking";
import { respond } from "@/lib/http";

export async function POST(request: Request) {
  return respond(async () => {
    const entry = await joinWaitlist(await request.json());
    return { customerId: entry.customer_id };
  });
}
