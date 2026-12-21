// Booking (online, walk-in, phone-in), the waitlist sign-up, status changes,
// and everything a customer can do from their "manage my booking" link.

import { now } from "./clock";
import { getConfig } from "./config";
import { sendTemplate } from "./messaging";
import {
  activeAppointments,
  availableSlots,
  findOrCreateCustomer,
  getBarber,
  getService,
  InputError,
  isFree,
  MIN_LEAD_MIN,
  moveAppointment,
  noShowCount,
  saveAppointment,
  shiftOn,
} from "./schedule";
import { all, insert, newId, SlotTakenError, update } from "./store";
import { fmtDay, fmtTime, fromManila, manilaDate, MINUTE } from "./time";
import type { Appointment, AppointmentStatus, Channel, Customer, Language } from "./types";
import { offerFreedSlot } from "./waitlist";

type CustomerInput = { name: string; phone: string; channel: Channel; language?: Language; consent?: boolean };

// ---------- Online booking (customer) ----------

export type BookingInput = CustomerInput & { branchId: string; serviceId: string; barberId: string; startsAt: string };

export async function createBooking(input: BookingInput) {
  if (!input.consent) throw new InputError("Please agree to the privacy notice to book.");
  const current = await now();
  const service = await getService(input.serviceId);
  const start = new Date(input.startsAt);
  if (Number.isNaN(start.getTime())) throw new InputError("Pick a time.");

  // Only allow times the booking page could have shown.
  const slots = await availableSlots(manilaDate(start), service, input.branchId, input.barberId, current);
  const slot = slots.find((s) => s.starts_at === start.toISOString());
  if (!slot) throw new InputError("That time is no longer open. Please pick another one.");

  const customer = await findOrCreateCustomer(input, current);
  const config = await getConfig();
  const needsDeposit = config.deposit.enabled && (await noShowCount(customer.id)) >= config.deposit.afterNoShows;

  const appointment = await saveAppointment(
    {
      customer_id: customer.id,
      barber_id: slot.barber_id,
      service_id: service.id,
      starts_at: slot.starts_at,
      ends_at: new Date(start.getTime() + service.duration_min * MINUTE).toISOString(),
      status: "booked",
      source: "online",
      confirmed_at: null,
      deposit_status: needsDeposit ? "pending" : "none",
      deposit_amount: needsDeposit ? config.deposit.amount : 0,
    },
    current,
  );

  if (needsDeposit) {
    await sendTemplate(customer, "deposit_request", "deposit", { appointment, vars: { amount: config.deposit.amount } });
  } else {
    await sendTemplate(customer, "confirmation", "confirmation", { appointment });
  }
  return { appointment, depositRequired: needsDeposit };
}

// ---------- Walk-in and phone-in booking (staff) ----------

export type StaffBookingInput = {
  type: "walk_in" | "phone";
  customerId?: string; // an existing customer, or else name/phone below
  name?: string;
  phone?: string;
  channel?: Channel;
  language?: Language;
  serviceId: string;
  barberId: string;
  startsAt: string; // ISO time, or "now" for a walk-in starting right away
  sendText: boolean;
};

export async function createStaffBooking(input: StaffBookingInput): Promise<Appointment> {
  const current = await now();
  const service = await getService(input.serviceId);
  const barber = await getBarber(input.barberId);

  let start: Date;
  if (input.startsAt === "now") {
    start = new Date(Math.floor(current.getTime() / (5 * MINUTE)) * 5 * MINUTE); // round down to 5 minutes
  } else {
    start = new Date(input.startsAt);
    if (Number.isNaN(start.getTime())) throw new InputError("Pick a time.");
  }
  const end = new Date(start.getTime() + service.duration_min * MINUTE);

  const shift = shiftOn(barber, manilaDate(start), await all("time_off"));
  if (!shift || start < shift.start || end > shift.end) {
    throw new InputError(`${barber.name} isn't working at that time.`);
  }
  const active = await activeAppointments();
  if (!isFree(active, barber.id, start, end)) {
    if (input.type !== "walk_in") throw new SlotTakenError();
    // Tell the front desk when this barber frees up, so they can tell the customer.
    const busyUntil = active
      .filter((a) => a.barber_id === barber.id && new Date(a.ends_at) > start && new Date(a.starts_at) < end)
      .reduce((latest, a) => (a.ends_at > latest ? a.ends_at : latest), start.toISOString());
    throw new InputError(`${barber.name} is busy until ${fmtTime(busyUntil)}. Pick another barber, or book it as a phone-in for a later time.`);
  }

  let customer: Customer;
  if (input.customerId) {
    const [found] = await all("customers", { id: input.customerId });
    if (!found) throw new InputError("Customer not found.");
    customer = found;
  } else {
    customer = await findOrCreateCustomer(
      { name: input.name ?? "", phone: input.phone ?? null, channel: input.channel ?? "sms", language: input.language },
      current,
    );
  }

  const appointment = await saveAppointment(
    {
      customer_id: customer.id,
      barber_id: barber.id,
      service_id: service.id,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      // A walk-in is standing in the shop, so it's confirmed. A phone-in still gets asked to confirm.
      status: input.type === "walk_in" ? "confirmed" : "booked",
      source: input.type,
      confirmed_at: input.type === "walk_in" ? current.toISOString() : null,
    },
    current,
  );
  if (input.sendText) await sendTemplate(customer, "confirmation", "confirmation", { appointment });
  return appointment;
}

// ---------- Waitlist sign-up ----------

export type WaitlistInput = CustomerInput & { branchId: string; serviceId: string; barberId: string; date: string };

export async function joinWaitlist(input: WaitlistInput) {
  if (!input.consent) throw new InputError("Please agree to the privacy notice to join the waitlist.");
  const current = await now();
  const service = await getService(input.serviceId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date < manilaDate(current)) {
    throw new InputError("Pick a day from today onward.");
  }
  const customer = await findOrCreateCustomer(input, current);

  const [already] = await all("waitlist", { customer_id: customer.id, date: input.date, status: "waiting" });
  if (already) return already;

  const entry = await insert("waitlist", {
    id: newId(),
    branch_id: input.branchId,
    customer_id: customer.id,
    service_id: service.id,
    barber_id: input.barberId === "any" ? null : input.barberId,
    date: input.date,
    status: "waiting",
    created_at: current.toISOString(),
  });
  await sendTemplate(customer, "waitlist_joined", "waitlist", {
    vars: { service: service.name, date: fmtDay(fromManila(input.date, "12:00")) },
  });
  return entry;
}

// ---------- Status changes (staff) ----------

/**
 * Changes an appointment's status and settles any deposit. Cancelling frees the slot
 * and texts the waitlist. Returns how many waitlist offers went out.
 */
export async function setAppointmentStatus(id: string, status: AppointmentStatus): Promise<number> {
  const current = await now();
  const [a] = await all("appointments", { id });
  if (!a) throw new InputError("Appointment not found.");

  let deposit = a.deposit_status;
  if (a.deposit_status === "paid" && status === "completed") deposit = "applied"; // counts toward the bill
  if (a.deposit_status === "paid" && status === "no_show") deposit = "forfeited"; // the shop keeps it
  if (a.deposit_status === "pending" && status === "cancelled") deposit = "none";

  await update("appointments", id, {
    status,
    deposit_status: deposit,
    confirmed_at: status === "confirmed" ? current.toISOString() : a.confirmed_at,
  });

  const wasHoldingSlot = a.status === "booked" || a.status === "confirmed";
  if (status === "cancelled" && wasHoldingSlot) return offerFreedSlot(a, current);
  return 0;
}

/** Staff marks a pending deposit as paid (e.g. paid in cash at the counter). */
export async function markDepositPaid(id: string): Promise<void> {
  const [a] = await all("appointments", { id });
  if (!a || a.deposit_status !== "pending") throw new InputError("No pending deposit on this appointment.");
  await confirmDeposit(a);
}

async function confirmDeposit(a: Appointment) {
  const current = await now();
  const updated = await update("appointments", a.id, { deposit_status: "paid", status: "confirmed", confirmed_at: current.toISOString() });
  const [customer] = await all("customers", { id: a.customer_id });
  await sendTemplate(customer, "deposit_paid", "deposit", { appointment: updated, vars: { amount: a.deposit_amount } });
}

// ---------- Loyalty ----------

export async function loyaltyFor(customer: Customer) {
  const config = await getConfig();
  const visits = (await all("appointments", { customer_id: customer.id, status: "completed" })).length;
  const stamps = visits - customer.rewards_redeemed * config.loyalty.visitsForReward;
  return {
    enabled: config.loyalty.enabled,
    visits,
    stamps,
    needed: config.loyalty.visitsForReward,
    reward: config.loyalty.reward,
    rewardReady: config.loyalty.enabled && stamps >= config.loyalty.visitsForReward,
  };
}

// ---------- "Manage my booking" link (customer, no account) ----------

async function byToken(token: string): Promise<Appointment> {
  const [a] = await all("appointments", { manage_token: token });
  if (!a) throw new InputError("This link is not valid.");
  return a;
}

export async function getManageView(token: string) {
  const current = await now();
  const a = await byToken(token);
  const [[customer], [service], [barber], [branch], services, history] = await Promise.all([
    all("customers", { id: a.customer_id }),
    all("services", { id: a.service_id }),
    all("barbers", { id: a.barber_id }),
    all("branches", { id: a.branch_id }),
    all("services"),
    all("appointments", { customer_id: a.customer_id }),
  ]);
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const active = a.status === "booked" || a.status === "confirmed";
  return {
    now: current.toISOString(),
    shopName: (await getConfig()).shopName,
    appointment: {
      starts_at: a.starts_at,
      ends_at: a.ends_at,
      status: a.status,
      deposit_status: a.deposit_status,
      deposit_amount: a.deposit_amount,
      service_id: a.service_id,
      branch_id: a.branch_id,
      barber_id: a.barber_id,
    },
    service,
    barber: { id: barber.id, name: barber.name },
    branch,
    customer: { name: customer.name, code: customer.code },
    canChange: active && new Date(a.starts_at).getTime() - current.getTime() > MIN_LEAD_MIN * MINUTE,
    history: history
      .filter((h) => h.id !== a.id)
      .sort((x, y) => y.starts_at.localeCompare(x.starts_at))
      .slice(0, 12)
      .map((h) => ({ starts_at: h.starts_at, status: h.status, service: serviceName.get(h.service_id) ?? "" })),
    loyalty: await loyaltyFor(customer),
  };
}

export async function manageAction(
  token: string,
  body: { action: "confirm" | "cancel" | "reschedule" | "pay_deposit"; startsAt?: string; barberId?: string; method?: "gcash" | "maya" },
) {
  const current = await now();
  const a = await byToken(token);
  const [customer] = await all("customers", { id: a.customer_id });
  const active = a.status === "booked" || a.status === "confirmed";
  if (!active) throw new InputError("This appointment can no longer be changed.");

  switch (body.action) {
    case "confirm": {
      if (a.deposit_status === "pending") throw new InputError("Please pay the deposit to confirm.");
      const updated = await update("appointments", a.id, { status: "confirmed", confirmed_at: current.toISOString() });
      await sendTemplate(customer, "reply_confirmed", "reply", { appointment: updated });
      return { ok: true };
    }
    case "cancel": {
      await setAppointmentStatus(a.id, "cancelled");
      await sendTemplate(customer, "reply_cancelled", "reply", { appointment: a });
      return { ok: true };
    }
    case "reschedule": {
      if (new Date(a.starts_at).getTime() - current.getTime() < MIN_LEAD_MIN * MINUTE) {
        throw new InputError("It's too close to your appointment to change it online. Please call the shop.");
      }
      const service = await getService(a.service_id);
      const date = manilaDate(body.startsAt ?? "");
      const slots = await availableSlots(date, service, a.branch_id, body.barberId ?? "any", current, { ignoreAppointmentId: a.id });
      const slot = slots.find((s) => s.starts_at === new Date(body.startsAt ?? "").toISOString());
      if (!slot) throw new InputError("That time is no longer open. Please pick another one.");
      const moved = await moveAppointment(a, slot.starts_at, slot.barber_id);
      await sendTemplate(customer, "rescheduled", "change", { appointment: moved });
      // The old time is free now: offer it to the waitlist.
      await offerFreedSlot(a, current);
      return { ok: true };
    }
    case "pay_deposit": {
      // Simulated GCash / Maya payment: no real money moves in this prototype.
      if (a.deposit_status !== "pending") throw new InputError("There's no deposit to pay.");
      await confirmDeposit(a);
      return { ok: true };
    }
    default:
      throw new InputError("Unknown action.");
  }
}

/** Slots a customer can move their booking to. */
export async function manageSlots(token: string, date: string, barberId: string) {
  const a = await byToken(token);
  const service = await getService(a.service_id);
  return availableSlots(date, service, a.branch_id, barberId, await now(), { ignoreAppointmentId: a.id });
}
