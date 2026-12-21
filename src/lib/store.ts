// The data store. Every other file reads and writes data only through
// the functions at the bottom of this file.
//
// - If SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set, data lives in Supabase.
// - If not, data lives in a local file (.data/db.json) so anyone on the team
//   can run the demo without a Supabase account.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TableName, Tables } from "./types";

/** Thrown when the database refuses a booking because the slot overlaps another one. */
export class SlotTakenError extends Error {
  constructor() {
    super("That time slot was just taken. Please pick another one.");
  }
}

/** Every table, children before parents (safe order for deleting; reverse it for inserting). */
export const TABLES: TableName[] = [
  "messages",
  "offers",
  "waitlist",
  "appointments",
  "customers",
  "time_off",
  "users",
  "barbers",
  "services",
  "branches",
  "invoices",
  "settings",
];

export function usingSupabase(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// ---------- Supabase version ----------

let client: SupabaseClient | null = null;
function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return client;
}

function fail(error: { code?: string; message: string }): never {
  // 23P01 = the no_double_booking rule in schema.sql was broken.
  if (error.code === "23P01") throw new SlotTakenError();
  throw new Error(error.message);
}

// ---------- Local file version ----------

type LocalDb = { [K in TableName]: Tables[K][] };

// On Vercel only /tmp can be written to, so use it there.
const DB_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), "trimtime-db.json")
  : path.join(process.cwd(), ".data", "db.json");

function emptyDb(): LocalDb {
  return Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as LocalDb;
}

function readLocal(): LocalDb {
  if (!fs.existsSync(DB_FILE)) return emptyDb();
  return { ...emptyDb(), ...JSON.parse(fs.readFileSync(DB_FILE, "utf8")) };
}

function writeLocal(db: LocalDb) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Postgres hands timestamps back as "2026-12-21T03:30:00+00:00", while the app writes
// "2026-12-21T03:30:00.000Z". Convert so every time has one format (sorting and exact
// matches then behave the same with Supabase as with the local file).
const PG_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?\+00:00$/;
function normalizeTimes<T>(row: T): T {
  const out = { ...(row as Record<string, unknown>) };
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === "string" && PG_TIME.test(v)) out[k] = new Date(v).toISOString();
  }
  return out as T;
}

function matches<T>(row: T, filter: Partial<T>): boolean {
  return Object.entries(filter).every(([k, v]) => row[k as keyof T] === v);
}

// ---------- The four functions the rest of the app uses ----------

/** All rows of a table, optionally only those whose columns equal the given values. */
export async function all<K extends TableName>(
  table: K,
  filter: Partial<Tables[K]> = {},
): Promise<Tables[K][]> {
  if (usingSupabase()) {
    const { data, error } = await supabase().from(table).select("*").match(filter).range(0, 49999);
    if (error) fail(error);
    return (data as Tables[K][]).map(normalizeTimes);
  }
  return readLocal()[table].filter((row) => matches(row, filter));
}

export async function insert<K extends TableName>(table: K, row: Tables[K]): Promise<Tables[K]> {
  if (usingSupabase()) {
    const { data, error } = await supabase().from(table).insert(row).select().single();
    if (error) fail(error);
    return normalizeTimes(data as Tables[K]);
  }
  const db = readLocal();
  db[table].push(row);
  writeLocal(db);
  return row;
}

/** Adds many rows in one go (used by the sample data, much faster on Supabase). */
export async function insertMany<K extends TableName>(table: K, rows: Tables[K][]): Promise<void> {
  if (rows.length === 0) return;
  if (usingSupabase()) {
    // Send big loads (like the demo data) in batches so no single request is too large.
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase().from(table).insert(rows.slice(i, i + 500));
      if (error) fail(error);
    }
    return;
  }
  const db = readLocal();
  (db[table] as Tables[K][]).push(...rows);
  writeLocal(db);
}

export async function update<K extends TableName>(
  table: K,
  id: string,
  patch: Partial<Tables[K]>,
): Promise<Tables[K]> {
  if (usingSupabase()) {
    const { data, error } = await supabase().from(table).update(patch as never).eq("id", id).select().single();
    if (error) fail(error);
    return normalizeTimes(data as Tables[K]);
  }
  const db = readLocal();
  const rows = db[table] as Tables[K][];
  const index = rows.findIndex((r) => (r as { id: string }).id === id);
  if (index === -1) throw new Error(`${table} ${id} not found`);
  rows[index] = { ...rows[index], ...patch };
  writeLocal(db);
  return rows[index];
}

/** Deletes one row. */
export async function remove(table: TableName, id: string): Promise<void> {
  if (usingSupabase()) {
    const { error } = await supabase().from(table).delete().eq("id", id);
    if (error) fail(error);
    return;
  }
  const db = readLocal();
  (db[table] as { id: string }[]) = (db[table] as { id: string }[]).filter((r) => r.id !== id);
  writeLocal(db);
}

/** Deletes every row in every table. Used by "Reset demo data" and backup restore. */
export async function clearAll(): Promise<void> {
  if (usingSupabase()) {
    for (const table of TABLES) {
      const { error } = await supabase().from(table).delete().neq("id", "");
      if (error) fail(error);
    }
    return;
  }
  writeLocal(emptyDb());
}

export function newId(): string {
  return crypto.randomUUID();
}
