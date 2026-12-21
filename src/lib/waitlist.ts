// The self-filling waitlist (the prototype's new idea).
//
// When an appointment is cancelled, the freed slot is texted to the people waiting
// for that day at that branch. The first one to reply YES gets it, with no work from staff.

import { getConfig } from "./config";
import { sendTemplate } from "./messaging";
import { activeAppointments, getService, isFree, MIN_LEAD_MIN, saveAppointment } from "./schedule";
import { all, insert, newId, SlotTakenError, update } from "./store";
import { fmtDay, fmtTime, manilaDate, MINUTE } from "./time";
import type { Appointment, Customer, Offer } from "./types";

/** Most people texted about one freed slot. */
const MAX_OFFERS = 5;

async function customer(id: string): Promise<Customer> {
  const [c] = await all("customers", { id });
  return c;
}

async function barberName(id: string): Promise<string> {
  const [b] = await all("barbers", { id });
  return b?.name ?? "your barber";
}

/** Called when an appointment is cancelled. Returns how many offers were sent. */
export async function offerFreedSlot(freed: Appointment, current: Date): Promise<number> {
  const start = new Date(freed.starts_at);
  if (start.getTime() - current.getTime() < MIN_LEAD_MIN * MINUTE) return 0; // too late to fill

  const waiting = (await all("waitlist", { status: "waiting", date: manilaDate(start), branch_id: freed.branch_id }))
    .filter((w) => w.customer_id !== freed.customer_id)
    .filter((w) => w.barber_id === null || w.barber_id === freed.barber_id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at)); // first come, first texted

  const config = await getConfig();
  const active = await activeAppointments();
  const expires = new Date(Math.min(current.getTime() + config.offerMinutes * MINUTE, start.getTime()));
  const barber = await barberName(freed.barber_id);
  let sent = 0;

  for (const entry of waiting) {
    if (sent >= MAX_OFFERS) break;
    const service = await getService(entry.service_id);
    const end = new Date(start.getTime() + service.duration_min * MINUTE);
    if (!isFree(active, freed.barber_id, start, end)) continue; // their service doesn't fit

    await insert("offers", {
      id: newId(),
      waitlist_id: entry.id,
      customer_id: entry.customer_id,
      barber_id: freed.barber_id,
      service_id: service.id,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: "pending",
      expires_at: expires.toISOString(),
      created_at: current.toISOString(),
    });
    await sendTemplate(await customer(entry.customer_id), "waitlist_offer", "offer", {
      vars: { service: service.name, barber, date: fmtDay(start), time: fmtTime(start) },
    });
    sent++;
  }
  return sent;
}

/**
 * Handles a YES/NO from a customer who has an open offer.
 * Returns false if they have no open offer, so the reply is about something else.
 */
export async function handleOfferReply(c: Customer, yes: boolean, current: Date): Promise<boolean> {
  const open = (await all("offers", { customer_id: c.id, status: "pending" }))
    .filter((o) => new Date(o.expires_at) > current)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const offer = open[0];
  if (!offer) return false;

  if (!yes) {
    await update("offers", offer.id, { status: "declined" });
    await sendTemplate(c, "waitlist_declined", "waitlist");
    return true;
  }

  let appointment: Appointment;
  try {
    appointment = await saveAppointment(
      {
        customer_id: c.id,
        barber_id: offer.barber_id,
        service_id: offer.service_id,
        starts_at: offer.starts_at,
        ends_at: offer.ends_at,
        status: "confirmed",
        source: "waitlist",
        confirmed_at: current.toISOString(),
      },
      current,
    );
  } catch (err) {
    if (!(err instanceof SlotTakenError)) throw err;
    await update("offers", offer.id, { status: "taken" });
    await sendTemplate(c, "waitlist_taken", "waitlist", { vars: { time: fmtTime(offer.starts_at) } });
    return true;
  }

  await update("offers", offer.id, { status: "accepted" });
  await update("waitlist", offer.waitlist_id, { status: "filled" });
  await sendTemplate(c, "waitlist_won", "waitlist", { appointment });
  await closeOffersThatNoLongerFit(c.id, current);
  return true;
}

/** After a slot is filled, tell the other people who were offered it. */
async function closeOffersThatNoLongerFit(winnerId: string, current: Date) {
  const active = await activeAppointments();
  for (const o of await all("offers", { status: "pending" })) {
    if (o.customer_id === winnerId) {
      await update("offers", o.id, { status: "taken" }); // they already got a slot
      continue;
    }
    if (isFree(active, o.barber_id, new Date(o.starts_at), new Date(o.ends_at))) continue;
    await update("offers", o.id, { status: "taken" });
    if (new Date(o.expires_at) > current) {
      await sendTemplate(await customer(o.customer_id), "waitlist_taken", "waitlist", { vars: { time: fmtTime(o.starts_at) } });
    }
  }
}

/** Marks offers past their reply window as expired. */
export async function expireOffers(current: Date): Promise<Offer[]> {
  const expired = (await all("offers", { status: "pending" })).filter((o) => new Date(o.expires_at) <= current);
  for (const o of expired) await update("offers", o.id, { status: "expired" });
  return expired;
}
