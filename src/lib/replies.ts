// Understanding what a customer texts back: YES to confirm (or grab a waitlist slot),
// NO to cancel. English, Tagalog and Ilocano replies are understood.

import { setAppointmentStatus } from "./booking";
import { now } from "./clock";
import { recordIncoming, sendTemplate } from "./messaging";
import { activeAppointments } from "./schedule";
import { all, update } from "./store";
import { fmtDay, fromManila } from "./time";
import { handleOfferReply } from "./waitlist";

const YES_WORDS = ["yes", "y", "oo", "opo", "oum", "sige", "ok", "okay", "confirm", "go", "wen", "wen apo"];
const NO_WORDS = ["no", "n", "hindi", "di", "cancel", "ayaw", "pass", "saan", "haan", "saan apo"];

export type ReplyIntent = "yes" | "no" | "unknown";

export function readIntent(body: string): ReplyIntent {
  const first = body.trim().toLowerCase().split(/[\s.,!?]+/)[0] ?? "";
  if (YES_WORDS.includes(first)) return "yes";
  if (NO_WORDS.includes(first)) return "no";
  return "unknown";
}

export async function handleReply(customerId: string, body: string): Promise<void> {
  const text = body.trim().slice(0, 300);
  if (!text) return;
  const [customer] = await all("customers", { id: customerId });
  if (!customer) throw new Error("Customer not found.");

  const current = await now();
  await recordIncoming(customer, text);
  const intent = readIntent(text);

  // An open waitlist offer is the newest thing we asked them about, so it comes first.
  if (intent !== "unknown" && (await handleOfferReply(customer, intent === "yes", current))) return;

  const upcoming = (await activeAppointments())
    .filter((a) => a.customer_id === customer.id && new Date(a.starts_at) > current)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];

  if (!upcoming) {
    // They replied to a waitlist offer that someone else already took, or that expired.
    const [waiting] = await all("waitlist", { customer_id: customer.id, status: "waiting" });
    if (waiting && intent === "yes") {
      await sendTemplate(customer, "waitlist_late", "waitlist", { vars: { date: fmtDay(fromManila(waiting.date, "12:00")) } });
    } else {
      await sendTemplate(customer, "reply_none", "reply");
    }
    return;
  }

  if (intent === "yes") {
    if (upcoming.status === "confirmed") {
      await sendTemplate(customer, "reply_already", "reply", { appointment: upcoming });
    } else if (upcoming.deposit_status === "pending") {
      await sendTemplate(customer, "deposit_request", "deposit", { appointment: upcoming, vars: { amount: upcoming.deposit_amount } });
    } else {
      const updated = await update("appointments", upcoming.id, { status: "confirmed", confirmed_at: current.toISOString() });
      await sendTemplate(customer, "reply_confirmed", "reply", { appointment: updated });
    }
  } else if (intent === "no") {
    await setAppointmentStatus(upcoming.id, "cancelled");
    await sendTemplate(customer, "reply_cancelled", "reply", { appointment: upcoming });
  } else {
    await sendTemplate(customer, "reply_unknown", "reply", { appointment: upcoming });
  }
}
