// The demo clock. During a pitch you can't wait 22 hours for a reminder to go out,
// so the dashboard can move "now" forward. The app always asks this file for the
// current time instead of calling new Date() directly.

import { all, insert, update } from "./store";

const KEY = "clock_offset_ms";

async function offsetMs(): Promise<number> {
  const [row] = await all("settings", { id: KEY });
  return row ? Number(row.value) : 0;
}

export async function now(): Promise<Date> {
  return new Date(Date.now() + (await offsetMs()));
}

export async function advanceClock(ms: number): Promise<void> {
  const [row] = await all("settings", { id: KEY });
  const value = String((row ? Number(row.value) : 0) + ms);
  if (row) await update("settings", KEY, { value });
  else await insert("settings", { id: KEY, value });
}
