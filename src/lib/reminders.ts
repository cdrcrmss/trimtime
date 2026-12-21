// Automatic jobs: the two reminders before each appointment (timing set in Settings),
// expiring waitlist offers, and releasing slots whose deposit was never paid.
//
// runReminders() is safe to call as often as you like: it only does what is due and
// remembers what it already sent. It runs every few seconds while a staff screen is open,
// whenever the demo clock moves, and from the Vercel cron job.

import { setAppointmentStatus } from "./booking";
import { now } from "./clock";
import { getConfig } from "./config";
import { sendTemplate } from "./messaging";
import { activeAppointments } from "./schedule";
import { all, update } from "./store";
import { HOUR, MINUTE } from "./time";
import { expireOffers } from "./waitlist";

export type TickResult = { sentFirst: number; sentSecond: number; offersExpired: number; depositsReleased: number };

export async function runReminders(): Promise<TickResult> {
  const current = await now();
  const config = await getConfig();
  const { first, second } = config.reminders;
  const result: TickResult = { sentFirst: 0, sentSecond: 0, offersExpired: (await expireOffers(current)).length, depositsReleased: 0 };

  for (const a of await activeAppointments()) {
    const start = new Date(a.starts_at).getTime();
    const untilStart = start - current.getTime();
    const bookedAhead = start - new Date(a.created_at).getTime(); // a booking made 5 hours ahead skips the 24-hour reminder
    if (untilStart <= 0) continue;
    const [customer] = await all("customers", { id: a.customer_id });

    // Unpaid deposit: release the slot after the time limit.
    if (a.deposit_status === "pending" && current.getTime() - new Date(a.created_at).getTime() > config.deposit.payWithinMinutes * MINUTE) {
      await setAppointmentStatus(a.id, "cancelled");
      await sendTemplate(customer, "deposit_expired", "deposit", { appointment: a });
      result.depositsReleased++;
      continue;
    }
    if (a.deposit_status === "pending") continue; // they get the deposit request, not reminders

    if (second.enabled && untilStart <= second.hours * HOUR && !a.reminder_second_at && bookedAhead > second.hours * HOUR) {
      await sendTemplate(customer, "reminder_second", "reminder", { appointment: a });
      await update("appointments", a.id, { reminder_second_at: current.toISOString() });
      result.sentSecond++;
    } else if (
      first.enabled &&
      untilStart <= first.hours * HOUR &&
      (!second.enabled || untilStart > second.hours * HOUR) &&
      !a.reminder_first_at &&
      bookedAhead > first.hours * HOUR
    ) {
      await sendTemplate(customer, "reminder_first", "reminder", { appointment: a });
      await update("appointments", a.id, { reminder_first_at: current.toISOString() });
      result.sentFirst++;
    }
  }
  return result;
}
