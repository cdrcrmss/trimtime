// Date and time helpers. The shop is in the Philippines (UTC+8, no daylight saving),
// so every date the user sees is in Asia/Manila time. Dates are stored as UTC ISO strings.

export const TIME_ZONE = "Asia/Manila";
export const SHOP_OPENS = "10:00";
export const SHOP_CLOSES = "19:00";
export const SLOT_STEP_MIN = 30;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** "2026-12-10" for the Manila calendar day that contains this moment. */
export function manilaDate(at: Date | string): string {
  const ms = new Date(at).getTime() + 8 * HOUR;
  return new Date(ms).toISOString().slice(0, 10);
}

/** The moment for a Manila date and clock time, e.g. ("2026-12-10", "15:30"). */
export function fromManila(date: string, hhmm: string): Date {
  return new Date(`${date}T${hhmm}:00+08:00`);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Every slot start time in a day: 10:00, 10:30, ... up to closing. */
export function dayTimes(date: string): Date[] {
  const times: Date[] = [];
  const close = fromManila(date, SHOP_CLOSES).getTime();
  for (let t = fromManila(date, SHOP_OPENS).getTime(); t < close; t += SLOT_STEP_MIN * MINUTE) {
    times.push(new Date(t));
  }
  return times;
}

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function fmtTime(at: Date | string): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(at));
}

export function fmtDay(at: Date | string): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(at));
}

export function fmtDateTime(at: Date | string): string {
  return `${fmtDay(at)}, ${fmtTime(at)}`;
}

/** The Monday of the week that contains a date. */
export function weekStart(date: string): string {
  const day = fromManila(date, "12:00").getUTCDay(); // 0 = Sunday
  return addDays(date, day === 0 ? -6 : 1 - day);
}
