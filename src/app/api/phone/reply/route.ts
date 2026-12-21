// POST /api/phone/reply with { customerId, body }: the customer texts back (features 3 and 4).
import { handleReply } from "@/lib/replies";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser();
    const { customerId, body } = await request.json();
    await handleReply(String(customerId), String(body ?? ""));
    return { ok: true };
  });
}
