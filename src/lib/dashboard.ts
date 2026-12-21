// Everything the schedule screen shows, for one day or one week at one branch.

import { now } from "./clock";
import { dayOffReason } from "./schedule";
import { all, usingSupabase } from "./store";
import { addDays, DAY, manilaDate, weekStart } from "./time";

export async function getSchedule(opts: { date: string; view: "day" | "week"; branchId: string }) {
  const current = await now();
  const [appointments, customers, barbers, services, waitlist, messages, timeOff, branches] = await Promise.all([
    all("appointments", { branch_id: opts.branchId }),
    all("customers"),
    all("barbers", { branch_id: opts.branchId }),
    all("services"),
    all("waitlist", { branch_id: opts.branchId }),
    all("messages"),
    all("time_off"),
    all("branches"),
  ]);
  const customerById = new Map(customers.map((c) => [c.id, c]));
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const barberById = new Map(barbers.map((b) => [b.id, b]));

  const first = opts.view === "week" ? weekStart(opts.date) : opts.date;
  const dates = Array.from({ length: opts.view === "week" ? 7 : 1 }, (_, i) => addDays(first, i));
  const inRange = (iso: string) => dates.includes(manilaDate(iso));
  const activeBarbers = barbers.filter((b) => b.active);

  const schedule = appointments
    .filter((a) => inRange(a.starts_at))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .map((a) => ({ ...a, customer: customerById.get(a.customer_id)!, service: serviceById.get(a.service_id)! }));

  // Who works when, so the calendar can grey out rest days and holidays.
  const shifts = dates.map((date) => ({
    date,
    barbers: activeBarbers.map((b) => {
      const reason = dayOffReason(b, date, timeOff);
      const h = b.working_hours[String(new Date(`${date}T12:00:00+08:00`).getUTCDay())];
      return { barber_id: b.id, off: reason, start: reason ? null : h?.start ?? null, end: reason ? null : h?.end ?? null };
    }),
  }));

  const waiting = waitlist
    .filter((w) => dates.includes(w.date) && w.status !== "removed")
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((w) => ({
      ...w,
      customer: customerById.get(w.customer_id)!,
      service: serviceById.get(w.service_id)!,
      barber: w.barber_id ? barberById.get(w.barber_id)?.name ?? null : null,
    }));

  // The last 30 days at this branch: the numbers the pitch is about.
  const since = current.getTime() - 30 * DAY;
  const recent = appointments.filter((a) => new Date(a.starts_at).getTime() >= since);
  const finished = recent.filter((a) => new Date(a.ends_at) <= current);
  const completed = finished.filter((a) => a.status === "completed").length;
  const noShows = finished.filter((a) => a.status === "no_show");
  const reminded = recent.filter((a) => a.reminder_first_at || a.reminder_second_at);
  const recovered = appointments.filter((a) => a.source === "waitlist" && a.status !== "cancelled");
  const branchAppointmentIds = new Set(appointments.map((a) => a.id));
  const price = (id: string) => serviceById.get(id)?.price ?? 0;

  const stats = {
    noShowRate: completed + noShows.length ? noShows.length / (completed + noShows.length) : 0,
    noShows: noShows.length,
    lostPesos: noShows.reduce((sum, a) => sum + price(a.service_id), 0),
    remindersSent: messages.filter((m) => m.kind === "reminder" && m.appointment_id && branchAppointmentIds.has(m.appointment_id) && new Date(m.created_at).getTime() >= since).length,
    confirmRate: reminded.length ? reminded.filter((a) => a.confirmed_at).length / reminded.length : 0,
    slotsRecovered: recovered.length,
    pesosRecovered: recovered.reduce((sum, a) => sum + price(a.service_id), 0),
    waiting: waitlist.filter((w) => w.status === "waiting" && w.date >= manilaDate(current)).length,
  };

  const recentMessages = messages
    .filter((m) => !m.appointment_id || branchAppointmentIds.has(m.appointment_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8)
    .map((m) => ({ ...m, customer: customerById.get(m.customer_id)! }));

  return {
    now: current.toISOString(),
    today: manilaDate(current),
    database: usingSupabase() ? "Supabase" : "Local file",
    branch: branches.find((b) => b.id === opts.branchId) ?? null,
    dates,
    barbers: activeBarbers,
    shifts,
    schedule,
    waitlist: waiting,
    stats,
    recentMessages,
  };
}

export type ScheduleData = Awaited<ReturnType<typeof getSchedule>>;
