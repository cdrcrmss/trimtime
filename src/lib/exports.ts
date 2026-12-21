// CSV exports (they open in Excel) and the full data backup / restore.

import { now } from "./clock";
import { InputError } from "./schedule";
import { all, clearAll, insertMany, TABLES } from "./store";
import { fmtDay, fmtTime, manilaDate } from "./time";
import type { TableName, Tables } from "./types";

function csv(headers: string[], rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // The \uFEFF mark at the start tells Excel the file is UTF-8 (so ₱ and ñ show correctly).
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export async function exportCsv(kind: string): Promise<{ filename: string; body: string }> {
  const [appointments, customers, services, barbers, branches, messages] = await Promise.all([
    all("appointments"),
    all("customers"),
    all("services"),
    all("barbers"),
    all("branches"),
    all("messages"),
  ]);
  const customer = new Map(customers.map((c) => [c.id, c]));
  const service = new Map(services.map((s) => [s.id, s]));
  const barber = new Map(barbers.map((b) => [b.id, b.name]));
  const branch = new Map(branches.map((b) => [b.id, b.name]));
  const stamp = manilaDate(await now());

  if (kind === "appointments") {
    const rows = appointments
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((a) => [
        manilaDate(a.starts_at),
        fmtTime(a.starts_at),
        branch.get(a.branch_id) ?? "",
        barber.get(a.barber_id) ?? "",
        customer.get(a.customer_id)?.code ?? "",
        customer.get(a.customer_id)?.name ?? "",
        service.get(a.service_id)?.name ?? "",
        service.get(a.service_id)?.price ?? 0,
        a.status,
        a.source,
        a.deposit_status,
        a.reminder_first_at ? "yes" : "no",
      ]);
    return {
      filename: `trimtime-appointments-${stamp}.csv`,
      body: csv(["Date", "Time", "Branch", "Barber", "Customer code", "Customer", "Service", "Price (PHP)", "Status", "Source", "Deposit", "Reminded"], rows),
    };
  }
  if (kind === "customers") {
    const rows = customers.map((c) => {
      const mine = appointments.filter((a) => a.customer_id === c.id);
      return [
        c.code,
        c.name,
        c.phone,
        c.channel,
        c.language,
        mine.filter((a) => a.status === "completed").length,
        mine.filter((a) => a.status === "no_show").length,
        c.consent_at ? fmtDay(c.consent_at) : "",
        c.notes,
      ];
    });
    return {
      filename: `trimtime-customers-${stamp}.csv`,
      body: csv(["Code", "Name", "Mobile", "Channel", "Language", "Visits", "No-shows", "Consent given", "Notes"], rows),
    };
  }
  if (kind === "messages") {
    const rows = messages
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((m) => [manilaDate(m.created_at), fmtTime(m.created_at), customer.get(m.customer_id)?.code ?? "", m.direction, m.channel, m.kind, m.status, m.segments, m.cost, m.body]);
    return {
      filename: `trimtime-messages-${stamp}.csv`,
      body: csv(["Date", "Time", "Customer code", "Direction", "Channel", "Type", "Status", "SMS parts", "Cost (PHP)", "Text"], rows),
    };
  }
  throw new InputError("Unknown export.");
}

export async function backup() {
  const tables = Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await all(t)] as const)));
  return { app: "trimtime", version: 2, exported_at: (await now()).toISOString(), tables };
}

/** Replaces ALL data with a backup file's contents. */
export async function restore(file: unknown) {
  const data = file as { app?: string; version?: number; tables?: Partial<Record<TableName, unknown[]>> };
  if (data?.app !== "trimtime" || data.version !== 2 || !data.tables) throw new InputError("This isn't a TrimTime backup file.");
  for (const t of TABLES) {
    if (!Array.isArray(data.tables[t])) throw new InputError(`The backup is missing the ${t} table.`);
  }
  if (!data.tables.users!.length) throw new InputError("The backup has no user accounts, so no one could sign in.");
  await clearAll();
  for (const t of [...TABLES].reverse()) {
    await insertMany(t, data.tables[t] as Tables[typeof t][]);
  }
}
