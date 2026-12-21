// Numbers for the Reports screen: no-shows before and after TrimTime, busiest times,
// messages and their cost, and money recovered.

import { now } from "./clock";
import { getConfig } from "./config";
import { all } from "./store";
import { addDays, DAY, HOUR, manilaDate, weekStart } from "./time";
import type { Appointment } from "./types";

const manilaHour = (iso: string) => new Date(new Date(iso).getTime() + 8 * HOUR).getUTCHours();
/** Monday = 0 ... Sunday = 6, the way PH calendars usually read. */
const mondayIndex = (iso: string) => (new Date(new Date(iso).getTime() + 8 * HOUR).getUTCDay() + 6) % 7;

function rate(list: Appointment[]) {
  const noShows = list.filter((a) => a.status === "no_show").length;
  const finished = noShows + list.filter((a) => a.status === "completed").length;
  return { rate: finished ? noShows / finished : 0, noShows, finished };
}

export async function getReports(branchId: string | "all") {
  const current = await now();
  const today = manilaDate(current);
  const config = await getConfig();
  const [allAppointments, services, messages, branches] = await Promise.all([
    all("appointments"),
    all("services"),
    all("messages"),
    all("branches"),
  ]);
  const appointments = branchId === "all" ? allAppointments : allAppointments.filter((a) => a.branch_id === branchId);
  const ids = new Set(appointments.map((a) => a.id));
  const price = new Map(services.map((s) => [s.id, s.price]));
  const past = appointments.filter((a) => new Date(a.ends_at) <= current);
  const day = (a: Appointment) => manilaDate(a.starts_at);

  // ---------- Before and after ----------
  const goLive = config.goLiveDate || addDays(today, -30);
  const before = past.filter((a) => day(a) < goLive && day(a) >= addDays(goLive, -30));
  const after = past.filter((a) => day(a) >= goLive);
  const b = rate(before);
  const a = rate(after);
  const lost = (list: Appointment[]) => list.filter((x) => x.status === "no_show").reduce((s, x) => s + (price.get(x.service_id) ?? 0), 0);

  // ---------- Weekly trend (last 10 weeks) ----------
  const thisWeek = weekStart(today);
  const weeks = Array.from({ length: 10 }, (_, i) => addDays(thisWeek, (i - 9) * 7)).map((start) => {
    const end = addDays(start, 7);
    const r = rate(past.filter((x) => day(x) >= start && day(x) < end));
    return { start, ...r, afterGoLive: start >= weekStart(goLive) };
  });

  // ---------- Busiest days and hours (last 60 days, not counting cancellations) ----------
  const since = current.getTime() - 60 * DAY;
  const busy = appointments.filter((x) => x.status !== "cancelled" && new Date(x.starts_at).getTime() >= since && new Date(x.starts_at) <= current);
  const hours = Array.from({ length: 11 }, (_, i) => 10 + i); // 10 AM to 8 PM
  const grid = Array.from({ length: 7 }, () => hours.map(() => 0));
  for (const x of busy) {
    const h = hours.indexOf(manilaHour(x.starts_at));
    if (h >= 0) grid[mondayIndex(x.starts_at)][h]++;
  }
  const byDay = grid.map((row) => row.reduce((s, n) => s + n, 0));
  const byHour = hours.map((_, i) => grid.reduce((s, row) => s + row[i], 0));

  // ---------- Messages and cost ----------
  const ours = messages.filter((m) => m.direction === "out" && (!m.appointment_id || ids.has(m.appointment_id) || branchId === "all"));
  const month = today.slice(0, 7);
  const thisMonth = ours.filter((m) => manilaDate(m.created_at).slice(0, 7) === month);
  const kinds = ["confirmation", "reminder", "offer", "waitlist", "reply", "deposit", "change"] as const;
  const sum = (list: typeof ours, f: (m: (typeof ours)[number]) => number) => list.reduce((s, m) => s + f(m), 0);

  // ---------- Money ----------
  const last30 = past.filter((x) => new Date(x.starts_at).getTime() >= current.getTime() - 30 * DAY);
  const sources = (["online", "walk_in", "phone", "waitlist"] as const).map((s) => ({ source: s, count: last30.filter((x) => x.source === s).length }));

  return {
    branches,
    goLive,
    beforeAfter: {
      before: { ...b, lostPesos: lost(before), from: addDays(goLive, -30), to: addDays(goLive, -1) },
      after: { ...a, lostPesos: lost(after), from: goLive, to: today },
    },
    weeks,
    busiest: { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], hours, grid, byDay, byHour, total: busy.length },
    messages: {
      total: ours.length,
      failed: ours.filter((m) => m.status === "failed").length,
      sms: ours.filter((m) => m.channel === "sms").length,
      messenger: ours.filter((m) => m.channel === "messenger").length,
      segments: sum(ours, (m) => m.segments),
      cost: sum(ours, (m) => m.cost),
      monthCount: thisMonth.length,
      monthCost: sum(thisMonth, (m) => m.cost),
      byKind: kinds.map((k) => ({ kind: k, count: ours.filter((m) => m.kind === k).length })),
    },
    money: {
      revenue30: last30.filter((x) => x.status === "completed").reduce((s, x) => s + (price.get(x.service_id) ?? 0), 0),
      recovered: appointments.filter((x) => x.source === "waitlist" && x.status !== "cancelled").reduce((s, x) => s + (price.get(x.service_id) ?? 0), 0),
      depositsKept: appointments.filter((x) => x.deposit_status === "forfeited").reduce((s, x) => s + x.deposit_amount, 0),
      sources,
    },
  };
}

export type ReportsData = Awaited<ReturnType<typeof getReports>>;
