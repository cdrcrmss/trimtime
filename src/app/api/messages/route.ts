// GET /api/messages?status=failed&kind=reminder: the message log with delivery status and cost.
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { respond } from "@/lib/http";
import { all } from "@/lib/store";

export async function GET(request: NextRequest) {
  return respond(async () => {
    await requireUser();
    const q = request.nextUrl.searchParams;
    const [messages, customers] = await Promise.all([all("messages"), all("customers")]);
    const c = new Map(customers.map((x) => [x.id, x]));
    const list = messages
      .filter((m) => !q.get("status") || m.status === q.get("status"))
      .filter((m) => !q.get("kind") || m.kind === q.get("kind"))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      total: list.length,
      failed: messages.filter((m) => m.status === "failed").length,
      messages: list.slice(0, 200).map((m) => ({ ...m, customer: { name: c.get(m.customer_id)?.name, code: c.get(m.customer_id)?.code } })),
    };
  });
}
