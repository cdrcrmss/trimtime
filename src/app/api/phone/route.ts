// GET /api/phone?customerId=...: the phone simulator's contact list and one conversation.
import type { NextRequest } from "next/server";
import { now } from "@/lib/clock";
import { requireUser } from "@/lib/auth";
import { ensureSeeded, respond } from "@/lib/http";
import { getConfig } from "@/lib/config";
import { all } from "@/lib/store";
import type { Message } from "@/lib/types";

export async function GET(request: NextRequest) {
  return respond(async () => {
    await ensureSeeded();
    await requireUser();
    const [customers, messages] = await Promise.all([all("customers"), all("messages")]);
    const last = new Map<string, Message>();
    for (const m of messages) {
      const prev = last.get(m.customer_id);
      if (!prev || prev.created_at < m.created_at) last.set(m.customer_id, m);
    }
    const contacts = customers
      .map((c) => ({
        ...c,
        last_message_at: last.get(c.id)?.created_at ?? null,
        last_message: last.get(c.id)?.body ?? null,
      }))
      .sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? "") || a.code.localeCompare(b.code));

    const customerId = request.nextUrl.searchParams.get("customerId");
    const thread = messages
      .filter((m) => m.customer_id === customerId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    return { shopName: (await getConfig()).shopName, now: (await now()).toISOString(), contacts, thread };
  });
}
