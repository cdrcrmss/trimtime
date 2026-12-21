// The customer list: visits, no-shows, notes, loyalty, and erasing a customer's data.

import { loyaltyFor } from "./booking";
import { now } from "./clock";
import { getConfig } from "./config";
import { InputError } from "./schedule";
import { all, remove, update } from "./store";

export async function listCustomers() {
  const current = await now();
  const config = await getConfig();
  const [customers, appointments] = await Promise.all([all("customers"), all("appointments")]);
  return customers
    .map((c) => {
      const mine = appointments.filter((a) => a.customer_id === c.id);
      const visits = mine.filter((a) => a.status === "completed");
      const noShows = mine.filter((a) => a.status === "no_show").length;
      const next = mine
        .filter((a) => (a.status === "booked" || a.status === "confirmed") && new Date(a.starts_at) > current)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
      const last = visits.sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
      return {
        ...c,
        visits: visits.length,
        noShows,
        lastVisit: last?.starts_at ?? null,
        nextAppointment: next?.starts_at ?? null,
        stamps: visits.length - c.rewards_redeemed * config.loyalty.visitsForReward,
        depositRequired: config.deposit.enabled && noShows >= config.deposit.afterNoShows,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCustomer(id: string) {
  const [c] = await all("customers", { id });
  if (!c) throw new InputError("Customer not found.");
  const [appointments, services, barbers, messages] = await Promise.all([
    all("appointments", { customer_id: id }),
    all("services"),
    all("barbers"),
    all("messages", { customer_id: id }),
  ]);
  const service = new Map(services.map((s) => [s.id, s.name]));
  const barber = new Map(barbers.map((b) => [b.id, b.name]));
  return {
    customer: c,
    loyalty: await loyaltyFor(c),
    messageCount: messages.length,
    history: appointments
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
      .map((a) => ({ id: a.id, starts_at: a.starts_at, status: a.status, source: a.source, service: service.get(a.service_id) ?? "", barber: barber.get(a.barber_id) ?? "" })),
  };
}

export async function updateCustomer(id: string, patch: { notes?: string; name?: string; redeemReward?: boolean }) {
  const [c] = await all("customers", { id });
  if (!c) throw new InputError("Customer not found.");
  const changes: { notes?: string; name?: string; rewards_redeemed?: number } = {};
  if (typeof patch.notes === "string") changes.notes = patch.notes.slice(0, 1000);
  if (typeof patch.name === "string" && patch.name.trim()) changes.name = patch.name.trim().slice(0, 60);
  if (patch.redeemReward) {
    if (!(await loyaltyFor(c)).rewardReady) throw new InputError("Not enough visits for a reward yet.");
    changes.rewards_redeemed = c.rewards_redeemed + 1;
  }
  return update("customers", id, changes);
}

/**
 * Erases a customer and everything about them (appointments, messages, waitlist entries).
 * This is the "right to erasure" under the Data Privacy Act. It cannot be undone.
 */
export async function eraseCustomer(id: string) {
  const [c] = await all("customers", { id });
  if (!c) throw new InputError("Customer not found.");
  for (const table of ["messages", "offers", "waitlist", "appointments"] as const) {
    for (const row of await all(table, { customer_id: id })) await remove(table, row.id);
  }
  await remove("customers", id);
}
