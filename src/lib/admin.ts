// Adding and editing branches, services, barbers, days off and team accounts (Settings).
// Each table lists exactly which fields can be set and how they are checked.

import { hashPassword, publicUser } from "./auth";
import { now } from "./clock";
import { InputError } from "./schedule";
import { all, insert, newId, remove, update } from "./store";
import type { Tables, WorkingHours } from "./types";

export const ADMIN_TABLES = ["branches", "services", "barbers", "time_off", "users"] as const;
export type AdminTable = (typeof ADMIN_TABLES)[number];

const text = (v: unknown, field: string, max = 80) => {
  if (typeof v !== "string" || !v.trim()) throw new InputError(`Enter a ${field}.`);
  return v.trim().slice(0, max);
};
const optionalText = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const whole = (v: unknown, field: string, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`${field} must be a whole number from ${min} to ${max}.`);
  return n;
};
const time = (v: unknown) => {
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new InputError("Times must look like 09:30.");
  return v;
};

function workingHours(v: unknown): WorkingHours {
  if (!v || typeof v !== "object") throw new InputError("Set the working hours.");
  const out: WorkingHours = {};
  for (const d of ["0", "1", "2", "3", "4", "5", "6"]) {
    const day = (v as Record<string, { start: string; end: string } | null>)[d];
    if (!day) {
      out[d] = null;
      continue;
    }
    const start = time(day.start);
    const end = time(day.end);
    if (end <= start) throw new InputError("A shift must end after it starts.");
    out[d] = { start, end };
  }
  return out;
}

/** Turns what the browser sent into a safe set of fields for the table. */
async function clean(table: AdminTable, body: Record<string, unknown>, creating: boolean): Promise<Record<string, unknown>> {
  const has = (k: string) => creating || k in body;
  const out: Record<string, unknown> = {};
  switch (table) {
    case "branches":
      if (has("name")) out.name = text(body.name, "branch name", 40);
      if (has("address")) out.address = optionalText(body.address);
      if (has("phone")) out.phone = optionalText(body.phone, 30);
      if (has("active")) out.active = body.active !== false;
      break;
    case "services":
      if (has("name")) out.name = text(body.name, "service name", 40);
      if (has("duration_min")) out.duration_min = whole(body.duration_min, "Duration (minutes)", 10, 480);
      if (has("price")) out.price = whole(body.price, "Price", 0, 100000);
      if (has("active")) out.active = body.active !== false;
      break;
    case "barbers":
      if (has("name")) out.name = text(body.name, "barber name", 40);
      if (has("specialty")) out.specialty = optionalText(body.specialty, 60);
      if (has("branch_id")) {
        const [branch] = await all("branches", { id: String(body.branch_id) });
        if (!branch) throw new InputError("Pick a branch.");
        out.branch_id = branch.id;
      }
      if (has("working_hours")) out.working_hours = workingHours(body.working_hours);
      if (has("active")) out.active = body.active !== false;
      break;
    case "time_off":
      if (typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) throw new InputError("Pick a date.");
      out.date = body.date;
      out.barber_id = body.barber_id ? String(body.barber_id) : null;
      out.branch_id = body.barber_id ? null : body.branch_id ? String(body.branch_id) : null;
      out.reason = optionalText(body.reason, 60) || "Day off";
      break;
    case "users": {
      if (has("name")) out.name = text(body.name, "name", 60);
      if (has("email")) {
        const email = text(body.email, "email", 120).toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new InputError("Enter a valid email.");
        const [taken] = await all("users", { email });
        if (taken && (creating || taken.id !== body.id)) throw new InputError("That email already has an account.");
        out.email = email;
      }
      if (has("role")) out.role = body.role === "owner" ? "owner" : "staff";
      if (has("branch_id")) out.branch_id = body.branch_id ? String(body.branch_id) : null;
      if (has("active")) out.active = body.active !== false;
      if (creating || (typeof body.password === "string" && body.password)) {
        if (typeof body.password !== "string" || body.password.length < 8) throw new InputError("Passwords need at least 8 characters.");
        out.password_hash = hashPassword(body.password);
      }
      break;
    }
  }
  return out;
}

export async function listAdmin(table: AdminTable) {
  const rows = await all(table);
  return table === "users" ? (rows as Tables["users"][]).map(publicUser) : rows;
}

export async function createAdmin(table: AdminTable, body: Record<string, unknown>) {
  const fields = await clean(table, body, true);
  const extra = table === "users" ? { created_at: (await now()).toISOString() } : {};
  const row = await insert(table, { id: newId(), ...fields, ...extra } as never);
  return table === "users" ? publicUser(row as Tables["users"]) : row;
}

export async function updateAdmin(table: AdminTable, id: string, body: Record<string, unknown>, actingUserId: string) {
  if (table === "time_off") throw new InputError("Delete the day off and add it again.");
  const fields = await clean(table, { ...body, id }, false);
  if (table === "users" && id === actingUserId && (fields.active === false || fields.role === "staff")) {
    throw new InputError("You can't deactivate or demote your own account.");
  }
  const row = await update(table, id, fields as never);
  return table === "users" ? publicUser(row as Tables["users"]) : row;
}

/** Only days off are deleted. Everything else is deactivated so past bookings keep their history. */
export async function deleteAdmin(table: AdminTable, id: string) {
  if (table !== "time_off") throw new InputError("Turn it off instead of deleting it, so past records stay intact.");
  await remove(table, id);
}
