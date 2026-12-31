// Shop-wide settings the owner can change in Settings. Stored as one JSON value
// in the settings table; anything missing falls back to the defaults below.

import { all, insert, update } from "./store";
import type { Language } from "./types";
import type { TemplateKey } from "./templates";

export type Config = {
  shopName: string;
  reminders: {
    first: { enabled: boolean; hours: number };
    second: { enabled: boolean; hours: number };
  };
  offerMinutes: number; // how long a waitlist offer stays open
  smsCost: number; // pesos per 160-character SMS part
  deposit: {
    enabled: boolean;
    afterNoShows: number; // customers with this many no-shows must pay a deposit
    amount: number; // pesos
    payWithinMinutes: number; // unpaid deposits release the slot after this
  };
  loyalty: { enabled: boolean; visitsForReward: number; reward: string };
  goLiveDate: string; // the day the shop started using TrimTime, for before/after reports
  plan: "starter" | "pro";
  templates: Partial<Record<Language, Partial<Record<TemplateKey, string>>>>; // the owner's edits
};

export const DEFAULT_CONFIG: Config = {
  shopName: process.env.SHOP_NAME ?? "Kanto Cuts",
  reminders: { first: { enabled: true, hours: 24 }, second: { enabled: true, hours: 2 } },
  offerMinutes: 15,
  smsCost: 0.56, // Semaphore's listed rate before VAT; the research paper uses the same figure
  deposit: { enabled: true, afterNoShows: 2, amount: 100, payWithinMinutes: 60 },
  loyalty: { enabled: true, visitsForReward: 10, reward: "Free haircut" },
  goLiveDate: "",
  plan: "pro",
  templates: {},
};

const KEY = "config";

export async function getConfig(): Promise<Config> {
  const [row] = await all("settings", { id: KEY });
  const saved = row ? (JSON.parse(row.value) as Partial<Config>) : {};
  return {
    ...DEFAULT_CONFIG,
    ...saved,
    reminders: { ...DEFAULT_CONFIG.reminders, ...saved.reminders },
    deposit: { ...DEFAULT_CONFIG.deposit, ...saved.deposit },
    loyalty: { ...DEFAULT_CONFIG.loyalty, ...saved.loyalty },
  };
}

export async function saveConfig(patch: Partial<Config>): Promise<Config> {
  const next = { ...(await getConfig()), ...patch };
  const value = JSON.stringify(next);
  const [row] = await all("settings", { id: KEY });
  if (row) await update("settings", KEY, { value });
  else await insert("settings", { id: KEY, value });
  return next;
}
