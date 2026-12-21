// GET /api/customers: the customer list with visits, no-shows and loyalty.
import { requireUser } from "@/lib/auth";
import { listCustomers } from "@/lib/customers";
import { respond } from "@/lib/http";

export async function GET() {
  return respond(async () => {
    await requireUser();
    return { customers: await listCustomers() };
  });
}
