// The shop's TrimTime subscription. GET: plan, usage and invoices.
// POST { invoiceId, method: "gcash" | "maya" }: SIMULATED payment. No real money moves.
import { requireUser } from "@/lib/auth";
import { now } from "@/lib/clock";
import { getConfig } from "@/lib/config";
import { respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";
import { all, update } from "@/lib/store";
import { manilaDate } from "@/lib/time";

const PLANS = [
  { id: "starter", name: "Starter", price: 299, smsIncluded: 300, branches: 1, features: ["Online booking", "SMS reminders", "Waitlist"] },
  { id: "pro", name: "Pro", price: 699, smsIncluded: 1000, branches: 5, features: ["Everything in Starter", "Multiple branches", "Reports and exports", "Deposits and loyalty"] },
];

export async function GET() {
  return respond(async () => {
    await requireUser(["owner"]);
    const month = manilaDate(await now()).slice(0, 7);
    const [invoices, messages, branches] = await Promise.all([all("invoices"), all("messages"), all("branches", { active: true })]);
    const smsThisMonth = messages.filter((m) => m.channel === "sms" && m.direction === "out" && manilaDate(m.created_at).slice(0, 7) === month);
    return {
      plans: PLANS,
      plan: (await getConfig()).plan,
      usage: { sms: smsThisMonth.reduce((s, m) => s + m.segments, 0), branches: branches.length },
      invoices: invoices.sort((a, b) => b.period.localeCompare(a.period)),
    };
  });
}

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser(["owner"]);
    const { invoiceId, method } = await request.json();
    if (method !== "gcash" && method !== "maya") throw new InputError("Pick GCash or Maya.");
    const [invoice] = await all("invoices", { id: String(invoiceId) });
    if (!invoice || invoice.status === "paid") throw new InputError("This invoice is already paid.");
    await update("invoices", invoice.id, { status: "paid", paid_via: method, paid_at: (await now()).toISOString() });
    return { ok: true };
  });
}
