// Sending messages to customers.
//
// Every message is saved to the messages table with its delivery status and cost; the
// "Customer phones" screen shows them. Wording comes from templates.ts in the customer's
// language, or from the owner's edited version in Settings.
//
// If SMS_MODE=live and a Semaphore API key is set, SMS customers also get a real text
// (Semaphore is a Philippine SMS gateway) and a failed send is saved as "failed".
// Messenger is simulated only: Meta allows free-form business messages only within 24 hours
// of the customer's last message, so real reminders need approved message templates.

import { now } from "./clock";
import { getConfig } from "./config";
import { all, insert, newId, update } from "./store";
import { DEFAULT_TEMPLATES, fillTemplate, type TemplateKey } from "./templates";
import { fmtDay, fmtTime } from "./time";
import type { Appointment, Customer, Message, MessageKind } from "./types";

const SMS_PART = 160;

/** The public address of the app, used in links inside messages. */
export function appUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export async function shopLabel(branchId: string | null): Promise<string> {
  const config = await getConfig();
  if (!branchId) return config.shopName;
  const [branch] = await all("branches", { id: branchId });
  return branch ? `${config.shopName} ${branch.name}` : config.shopName;
}

/** The {placeholders} that describe an appointment. */
export async function appointmentVars(a: Appointment): Promise<Record<string, string>> {
  const [[service], [barber]] = await Promise.all([all("services", { id: a.service_id }), all("barbers", { id: a.barber_id })]);
  return {
    service: service?.name ?? "appointment",
    barber: barber?.name ?? "your barber",
    shop: await shopLabel(a.branch_id),
    date: fmtDay(a.starts_at),
    time: fmtTime(a.starts_at),
    link: `${appUrl()}/a/${a.manage_token}`,
  };
}

export async function renderTemplate(customer: Customer, key: TemplateKey, vars: Record<string, string | number>): Promise<string> {
  const config = await getConfig();
  const lang = customer.language ?? "en";
  const pick = (k: TemplateKey) => config.templates[lang]?.[k] || DEFAULT_TEMPLATES[lang][k];
  return fillTemplate(pick(key), {
    name: customer.name.split(" ")[0],
    book_link: `${appUrl()}/book`,
    minutes: config.offerMinutes,
    shop: config.shopName,
    reply_hint: pick("reply_hint"),
    ...vars,
  });
}

/**
 * Sends a templated message. Returns null for customers with no phone number
 * (walk-ins who didn't give one), since there is nowhere to send it.
 */
export async function sendTemplate(
  customer: Customer,
  key: TemplateKey,
  kind: MessageKind,
  opts: { appointment?: Appointment; vars?: Record<string, string | number> } = {},
): Promise<Message | null> {
  if (!customer.phone) return null;
  const vars = { ...(opts.appointment ? await appointmentVars(opts.appointment) : {}), ...opts.vars };
  if (opts.appointment && opts.appointment.status !== "booked" && (key === "reminder_first" || key === "reminder_second")) {
    vars.reply_hint = ""; // already confirmed: no need to ask again
  }
  const body = await renderTemplate(customer, key, vars);
  return deliver(customer, body, kind, opts.appointment?.id ?? null);
}

async function deliver(customer: Customer, body: string, kind: MessageKind, appointmentId: string | null): Promise<Message> {
  const config = await getConfig();
  const segments = customer.channel === "sms" ? Math.max(1, Math.ceil(body.length / SMS_PART)) : 0;
  const message = await insert("messages", {
    id: newId(),
    customer_id: customer.id,
    appointment_id: appointmentId,
    direction: "out",
    channel: customer.channel,
    kind,
    body,
    status: "sent",
    error: null,
    segments,
    cost: segments * config.smsCost,
    created_at: (await now()).toISOString(),
  });
  if (customer.channel === "sms" && process.env.SMS_MODE === "live" && process.env.SEMAPHORE_API_KEY) {
    const error = await sendRealSms(customer.phone!, body);
    if (error) return update("messages", message.id, { status: "failed", error });
  }
  return message;
}

/** Sends a failed message again. */
export async function retryMessage(id: string): Promise<Message> {
  const [m] = await all("messages", { id });
  const [customer] = m ? await all("customers", { id: m.customer_id }) : [];
  if (!m || !customer || m.status !== "failed") throw new Error("Only failed messages can be retried.");
  await update("messages", id, { error: `${m.error ?? ""} (retried)` });
  return deliver(customer, m.body, m.kind, m.appointment_id);
}

/** Saves a reply the customer typed (in the phone simulator). */
export async function recordIncoming(customer: Customer, body: string): Promise<Message> {
  return insert("messages", {
    id: newId(),
    customer_id: customer.id,
    appointment_id: null,
    direction: "in",
    channel: customer.channel,
    kind: "inbound",
    body,
    status: "received",
    error: null,
    segments: 0,
    cost: 0,
    created_at: (await now()).toISOString(),
  });
}

/** Returns an error message, or null if Semaphore accepted the SMS. */
async function sendRealSms(phone: string, body: string): Promise<string | null> {
  const form = new URLSearchParams({ apikey: process.env.SEMAPHORE_API_KEY!, number: phone, message: body });
  if (process.env.SEMAPHORE_SENDER_NAME) form.set("sendername", process.env.SEMAPHORE_SENDER_NAME);
  try {
    const res = await fetch("https://api.semaphore.co/api/v4/messages", { method: "POST", body: form });
    return res.ok ? null : `Semaphore ${res.status}: ${(await res.text()).slice(0, 200)}`;
  } catch (err) {
    return `Network error: ${(err as Error).message}`;
  }
}
