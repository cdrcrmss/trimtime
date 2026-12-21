// The barbers' schedule: working hours, days off, which times are free,
// and saving appointments without double-booking.

import { randomBytes } from "node:crypto";
import { all, insert, newId, SlotTakenError, update } from "./store";
import { fromManila, MINUTE, overlaps, SLOT_STEP_MIN } from "./time";
import {
  ACTIVE_STATUSES,
  type Appointment,
  type Barber,
  type Channel,
  type Customer,
  type Language,
  type Service,
  type TimeOff,
} from "./types";

/** Customers must book at least this far ahead. */
export const MIN_LEAD_MIN = 30;

/** A mistake in what the user sent (shown to them as-is). */
export class InputError extends Error {}

export async function getService(id: string): Promise<Service> {
  const [service] = await all("services", { id });
  if (!service) throw new InputError("Unknown service.");
  return service;
}

export async function getBarber(id: string): Promise<Barber> {
  const [barber] = await all("barbers", { id });
  if (!barber) throw new InputError("Unknown barber.");
  return barber;
}

export async function activeAppointments(): Promise<Appointment[]> {
  const rows = await all("appointments");
  return rows.filter((a) => ACTIVE_STATUSES.includes(a.status));
}

/** Weekday of a Manila date, 0 = Sunday. */
export function weekday(date: string): number {
  return fromManila(date, "12:00").getUTCDay();
}

/** Why a barber isn't working on a date, or null if they are. */
export function dayOffReason(barber: Barber, date: string, timeOff: TimeOff[]): string | null {
  const off = timeOff.find(
    (t) =>
      t.date === date &&
      (t.barber_id === barber.id || (t.barber_id === null && (t.branch_id === null || t.branch_id === barber.branch_id))),
  );
  if (off) return off.reason || "Day off";
  if (!barber.working_hours[String(weekday(date))]) return "Rest day";
  return null;
}

/** The barber's working hours on a date as two moments, or null if they're off. */
export function shiftOn(barber: Barber, date: string, timeOff: TimeOff[]): { start: Date; end: Date } | null {
  if (!barber.active || dayOffReason(barber, date, timeOff)) return null;
  const hours = barber.working_hours[String(weekday(date))]!;
  return { start: fromManila(date, hours.start), end: fromManila(date, hours.end) };
}

/** True when the barber has nothing booked that overlaps start..end. */
export function isFree(active: Appointment[], barberId: string, start: Date, end: Date, ignoreId?: string): boolean {
  return !active.some(
    (a) => a.id !== ignoreId && a.barber_id === barberId && overlaps(start, end, new Date(a.starts_at), new Date(a.ends_at)),
  );
}

export type Slot = { starts_at: string; barber_id: string };

/**
 * Open times on a date for a service at a branch. With barberId "any", each time is listed
 * once, with the first barber who is working and free then.
 */
export async function availableSlots(
  date: string,
  service: Service,
  branchId: string,
  barberId: string,
  current: Date,
  opts: { leadMinutes?: number; ignoreAppointmentId?: string } = {},
): Promise<Slot[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new InputError("Pick a day.");
  const barbers = (await all("barbers", { branch_id: branchId, active: true })).filter((b) => barberId === "any" || b.id === barberId);
  const [active, timeOff] = await Promise.all([activeAppointments(), all("time_off")]);
  const earliest = current.getTime() + (opts.leadMinutes ?? MIN_LEAD_MIN) * MINUTE;

  const byTime = new Map<number, string>();
  for (const barber of barbers) {
    const shift = shiftOn(barber, date, timeOff);
    if (!shift) continue;
    for (let t = shift.start.getTime(); t + service.duration_min * MINUTE <= shift.end.getTime(); t += SLOT_STEP_MIN * MINUTE) {
      if (t < earliest || byTime.has(t)) continue;
      if (isFree(active, barber.id, new Date(t), new Date(t + service.duration_min * MINUTE), opts.ignoreAppointmentId)) {
        byTime.set(t, barber.id);
      }
    }
  }
  return [...byTime.entries()]
    .sort(([a], [b]) => a - b)
    .map(([t, barber_id]) => ({ starts_at: new Date(t).toISOString(), barber_id }));
}

type NewAppointment = Pick<
  Appointment,
  "customer_id" | "barber_id" | "service_id" | "starts_at" | "ends_at" | "status" | "source" | "confirmed_at"
> &
  Partial<Pick<Appointment, "deposit_status" | "deposit_amount">>;

/**
 * Saves an appointment. Checks for overlaps first; with Supabase the database also
 * enforces it (no_double_booking constraint), which covers two people pressing "Book"
 * at the same moment.
 */
export async function saveAppointment(fields: NewAppointment, current: Date): Promise<Appointment> {
  const barber = await getBarber(fields.barber_id);
  const active = await activeAppointments();
  if (!isFree(active, fields.barber_id, new Date(fields.starts_at), new Date(fields.ends_at))) {
    throw new SlotTakenError();
  }
  return insert("appointments", {
    id: newId(),
    branch_id: barber.branch_id,
    deposit_status: "none",
    deposit_amount: 0,
    ...fields,
    manage_token: randomBytes(9).toString("base64url"),
    reminder_first_at: null,
    reminder_second_at: null,
    created_at: current.toISOString(),
  });
}

/** Moves an appointment to a new time (and maybe barber), keeping everything else. */
export async function moveAppointment(a: Appointment, startsAt: string, barberId: string): Promise<Appointment> {
  const service = await getService(a.service_id);
  const start = new Date(startsAt);
  const end = new Date(start.getTime() + service.duration_min * MINUTE);
  if (!isFree(await activeAppointments(), barberId, start, end, a.id)) throw new SlotTakenError();
  return update("appointments", a.id, {
    barber_id: barberId,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    reminder_first_at: null, // reminders go out again for the new time
    reminder_second_at: null,
  });
}

/** Philippine mobile numbers, stored as 09XXXXXXXXX. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("63") ? `0${digits.slice(2)}` : digits;
  if (!/^09\d{9}$/.test(local)) throw new InputError("Enter a Philippine mobile number, like 0917 123 4567.");
  return local;
}

/** Finds the customer by phone number, or adds them. Without a phone, always adds a new one. */
export async function findOrCreateCustomer(
  input: { name: string; phone: string | null; channel: Channel; language?: Language; consent?: boolean },
  current: Date,
): Promise<Customer> {
  const phone = input.phone?.trim() ? normalizePhone(input.phone) : null;
  const name = input.name.trim().slice(0, 60);
  if (!name) throw new InputError("Enter a name.");
  if (input.channel !== "sms" && input.channel !== "messenger") throw new InputError("Pick SMS or Messenger.");
  const language: Language = input.language && ["en", "tl", "ilo"].includes(input.language) ? input.language : "en";

  if (phone) {
    const [existing] = await all("customers", { phone });
    if (existing) {
      // Keep their latest choices, and record consent if they just gave it.
      return update("customers", existing.id, {
        channel: input.channel,
        language,
        consent_at: existing.consent_at ?? (input.consent ? current.toISOString() : null),
      });
    }
  }

  const highest = Math.max(0, ...(await all("customers")).map((c) => Number(c.code.slice(1)) || 0));
  return insert("customers", {
    id: newId(),
    code: `C${String(highest + 1).padStart(2, "0")}`,
    name,
    phone,
    channel: input.channel,
    language,
    notes: "",
    consent_at: input.consent ? current.toISOString() : null,
    rewards_redeemed: 0,
    created_at: current.toISOString(),
  });
}

/** How many no-shows a customer has. */
export async function noShowCount(customerId: string): Promise<number> {
  return (await all("appointments", { customer_id: customerId, status: "no_show" })).length;
}
