// GET/PUT /api/settings: the owner's shop settings (reminders, templates, deposits, loyalty).
import { requireUser } from "@/lib/auth";
import { type Config, getConfig, saveConfig } from "@/lib/config";
import { respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";
import { DEFAULT_TEMPLATES, LANGUAGES, TEMPLATE_KEYS } from "@/lib/templates";

export async function GET() {
  return respond(async () => {
    await requireUser(["owner"]);
    return { config: await getConfig(), defaults: DEFAULT_TEMPLATES };
  });
}

const num = (v: unknown, min: number, max: number, label: string) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new InputError(`${label} must be between ${min} and ${max}.`);
  return n;
};

export async function PUT(request: Request) {
  return respond(async () => {
    await requireUser(["owner"]);
    const b = (await request.json()) as Partial<Config>;
    const patch: Partial<Config> = {};
    if (b.shopName !== undefined) {
      if (!String(b.shopName).trim()) throw new InputError("Enter the shop name.");
      patch.shopName = String(b.shopName).trim().slice(0, 40);
    }
    if (b.reminders) {
      const first = { enabled: !!b.reminders.first?.enabled, hours: num(b.reminders.first?.hours, 1, 168, "First reminder hours") };
      const second = { enabled: !!b.reminders.second?.enabled, hours: num(b.reminders.second?.hours, 1, 48, "Second reminder hours") };
      if (first.enabled && second.enabled && second.hours >= first.hours) throw new InputError("The second reminder must come closer to the appointment than the first.");
      patch.reminders = { first, second };
    }
    if (b.offerMinutes !== undefined) patch.offerMinutes = num(b.offerMinutes, 5, 120, "Offer time");
    if (b.smsCost !== undefined) patch.smsCost = num(b.smsCost, 0, 10, "SMS cost");
    if (b.deposit) {
      patch.deposit = {
        enabled: !!b.deposit.enabled,
        afterNoShows: num(b.deposit.afterNoShows, 1, 10, "No-shows before a deposit"),
        amount: num(b.deposit.amount, 0, 5000, "Deposit"),
        payWithinMinutes: num(b.deposit.payWithinMinutes, 10, 1440, "Time to pay"),
      };
    }
    if (b.loyalty) {
      patch.loyalty = {
        enabled: !!b.loyalty.enabled,
        visitsForReward: num(b.loyalty.visitsForReward, 2, 50, "Visits for a reward"),
        reward: String(b.loyalty.reward ?? "").trim().slice(0, 40) || "Free haircut",
      };
    }
    if (b.goLiveDate !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.goLiveDate))) throw new InputError("Pick the go-live date.");
      patch.goLiveDate = String(b.goLiveDate);
    }
    if (b.plan !== undefined) {
      if (b.plan !== "starter" && b.plan !== "pro") throw new InputError("Unknown plan.");
      patch.plan = b.plan;
    }
    if (b.templates) {
      // Keep only known languages and templates; an empty text means "use the default".
      const templates: Config["templates"] = {};
      for (const { id } of LANGUAGES) {
        for (const key of TEMPLATE_KEYS) {
          const v = b.templates[id]?.[key];
          if (typeof v === "string" && v.trim() && v.trim() !== DEFAULT_TEMPLATES[id][key]) {
            (templates[id] ??= {})[key] = v.trim().slice(0, 480);
          }
        }
      }
      patch.templates = templates;
    }
    return { config: await saveConfig(patch) };
  });
}
