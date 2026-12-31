"use client";

// Messages & reminders (timing and templates), deposits & loyalty, team, billing, backup & privacy.

import { Download, Plus, RotateCcw, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buttonClass, Card, Field, inputClass, Modal, peso, Toggle } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { Config } from "@/lib/config";
import { DEFAULT_TEMPLATES, LANGUAGES, PLACEHOLDERS, TEMPLATE_KEYS, TEMPLATE_LABELS, type TemplateKey } from "@/lib/templates";
import { fmtDateTime } from "@/lib/time";
import type { Branch, Invoice, Language, Role } from "@/lib/types";
import { type Notify, SectionIntro, useAdmin } from "./shared";

type Save = (patch: Partial<Config>) => Promise<void>;

// ---------- Messages & reminders ----------

export function MessagesSection({ config, onSave }: { config: Config; onSave: Save }) {
  const [reminders, setReminders] = useState(config.reminders);
  const [offerMinutes, setOfferMinutes] = useState(config.offerMinutes);
  const [smsCost, setSmsCost] = useState(config.smsCost);
  const [lang, setLang] = useState<Language>("tl");
  const [templates, setTemplates] = useState(config.templates);

  const value = (key: TemplateKey) => templates[lang]?.[key] ?? DEFAULT_TEMPLATES[lang][key];
  const edited = (key: TemplateKey) => templates[lang]?.[key] !== undefined && templates[lang]?.[key] !== DEFAULT_TEMPLATES[lang][key];
  const setValue = (key: TemplateKey, text: string) => setTemplates({ ...templates, [lang]: { ...templates[lang], [key]: text } });
  const reset = (key: TemplateKey) => {
    const copy = { ...templates[lang] };
    delete copy[key];
    setTemplates({ ...templates, [lang]: copy });
  };

  return (
    <div className="space-y-6">
      <div>
        <SectionIntro title="Reminder timing">Reminders go out automatically before each appointment. Customers reply YES or NO.</SectionIntro>
        <Card>
          <div className="grid gap-5 p-5 md:grid-cols-2">
            {(["first", "second"] as const).map((k) => (
              <div key={k} className="space-y-3 rounded-xl border border-line p-4">
                <Toggle on={reminders[k].enabled} onChange={(enabled) => setReminders({ ...reminders, [k]: { ...reminders[k], enabled } })} label={k === "first" ? "First reminder" : "Second reminder"} />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="number"
                    min={1}
                    value={reminders[k].hours}
                    disabled={!reminders[k].enabled}
                    onChange={(e) => setReminders({ ...reminders, [k]: { ...reminders[k], hours: Number(e.target.value) } })}
                    className={`${inputClass} w-24`}
                  />
                  hours before the appointment
                </label>
              </div>
            ))}
            <Field label="Waitlist offer stays open for" hint="After this, the slot goes to the next person.">
              <div className="flex items-center gap-2 text-sm">
                <input type="number" min={5} value={offerMinutes} onChange={(e) => setOfferMinutes(Number(e.target.value))} className={`${inputClass} w-24`} /> minutes
              </div>
            </Field>
            <Field label="SMS cost per 160-character part" hint="Used for the cost report. Semaphore lists ₱0.56 before VAT.">
              <div className="flex items-center gap-2 text-sm">
                ₱ <input type="number" step="0.01" min={0} value={smsCost} onChange={(e) => setSmsCost(Number(e.target.value))} className={`${inputClass} w-24`} />
              </div>
            </Field>
          </div>
          <div className="border-t border-line px-5 py-3">
            <button onClick={() => onSave({ reminders, offerMinutes, smsCost })} className={buttonClass.primary}>
              Save timing
            </button>
          </div>
        </Card>
      </div>

      <div>
        <SectionIntro title="Message templates">
          Each customer gets messages in the language they picked. Words in braces are filled in automatically: <span className="font-mono text-xs">{PLACEHOLDERS}</span>
        </SectionIntro>
        <Card>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <div className="flex rounded-lg border border-line p-1 text-sm">
              {LANGUAGES.map((l) => (
                <button key={l.id} onClick={() => setLang(l.id)} className={`rounded-md px-3 py-1 font-medium ${lang === l.id ? "bg-stone-100" : "text-muted"}`}>
                  {l.label}
                </button>
              ))}
            </div>
            {lang === "ilo" && <p className="text-xs text-amber-800">Ilocano text is a draft: have a native speaker check it.</p>}
          </div>
          <ul className="divide-y divide-line">
            {TEMPLATE_KEYS.map((key) => {
              const text = value(key);
              return (
                <li key={key} className="grid gap-2 px-5 py-4 md:grid-cols-[200px_1fr]">
                  <div>
                    <p className="text-sm font-medium">{TEMPLATE_LABELS[key]}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {text.length} characters · {Math.max(1, Math.ceil(text.length / 160))} SMS part{text.length > 160 ? "s" : ""}
                    </p>
                    {edited(key) && (
                      <button onClick={() => reset(key)} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                        <RotateCcw className="size-3" /> Use default
                      </button>
                    )}
                  </div>
                  <textarea value={text} onChange={(e) => setValue(key, e.target.value)} rows={key === "reply_hint" ? 1 : 3} className={inputClass} />
                </li>
              );
            })}
          </ul>
          <div className="sticky bottom-0 border-t border-line bg-surface px-5 py-3">
            <button onClick={() => onSave({ templates })} className={buttonClass.primary}>
              Save templates
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---------- Deposits & loyalty ----------

export function DepositsSection({ config, onSave }: { config: Config; onSave: Save }) {
  const [deposit, setDeposit] = useState(config.deposit);
  const [loyalty, setLoyalty] = useState(config.loyalty);
  return (
    <div className="space-y-6">
      <div>
        <SectionIntro title="No-show deposit">
          Customers who missed appointments before must pay a small deposit through GCash or Maya to keep their slot. It counts toward the bill when they show up, and the shop keeps it if they don&apos;t. (Payments are simulated in this prototype.)
        </SectionIntro>
        <Card>
          <div className="space-y-4 p-5">
            <Toggle on={deposit.enabled} onChange={(enabled) => setDeposit({ ...deposit, enabled })} label="Ask repeat no-shows for a deposit" />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="After this many no-shows">
                <input type="number" min={1} value={deposit.afterNoShows} onChange={(e) => setDeposit({ ...deposit, afterNoShows: Number(e.target.value) })} className={inputClass} />
              </Field>
              <Field label="Deposit (₱)">
                <input type="number" min={0} value={deposit.amount} onChange={(e) => setDeposit({ ...deposit, amount: Number(e.target.value) })} className={inputClass} />
              </Field>
              <Field label="Must pay within (minutes)" hint="Unpaid bookings are released after this.">
                <input type="number" min={10} value={deposit.payWithinMinutes} onChange={(e) => setDeposit({ ...deposit, payWithinMinutes: Number(e.target.value) })} className={inputClass} />
              </Field>
            </div>
          </div>
          <div className="border-t border-line px-5 py-3">
            <button onClick={() => onSave({ deposit })} className={buttonClass.primary}>
              Save deposit rules
            </button>
          </div>
        </Card>
      </div>
      <div>
        <SectionIntro title="Loyalty card">Every completed visit earns a stamp. Customers see their card on their booking link; staff redeem the reward from the customer&apos;s profile.</SectionIntro>
        <Card>
          <div className="space-y-4 p-5">
            <Toggle on={loyalty.enabled} onChange={(enabled) => setLoyalty({ ...loyalty, enabled })} label="Loyalty card is on" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Visits for a reward">
                <input type="number" min={2} value={loyalty.visitsForReward} onChange={(e) => setLoyalty({ ...loyalty, visitsForReward: Number(e.target.value) })} className={inputClass} />
              </Field>
              <Field label="Reward">
                <input value={loyalty.reward} onChange={(e) => setLoyalty({ ...loyalty, reward: e.target.value })} className={inputClass} />
              </Field>
            </div>
          </div>
          <div className="border-t border-line px-5 py-3">
            <button onClick={() => onSave({ loyalty })} className={buttonClass.primary}>
              Save loyalty card
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---------- Team ----------

type TeamUser = { id: string; name: string; email: string; role: Role; branch_id: string | null; active: boolean };

export function TeamSection({ notify, selfId }: { notify: Notify; selfId: string }) {
  const users = useAdmin<TeamUser>("users", notify);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "", role: "staff" as Role, branch_id: "", password: "" });
  const [resetFor, setResetFor] = useState<TeamUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  useEffect(() => {
    api<{ rows: Branch[] }>("/api/admin/branches").then((r) => setBranches(r.rows));
  }, []);

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <SectionIntro title="Team">Owners see everything. Staff see the schedule, customers and messages, but not reports or settings. Staff tied to a branch only see that branch.</SectionIntro>
        <button onClick={() => setAdding(true)} className={`${buttonClass.secondary} mb-4`}>
          <Plus className="size-4" /> Add person
        </button>
      </div>
      <Card>
        <ul className="divide-y divide-line">
          {users.rows?.map((u) => (
            <li key={u.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${u.active ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {u.name} {u.id === selfId && <span className="text-xs font-normal text-muted">(you)</span>}
                </p>
                <p className="text-xs text-muted">{u.email}</p>
              </div>
              <select value={u.role} disabled={u.id === selfId} onChange={(e) => users.save(u.id, { role: e.target.value }, "Role changed.")} className="rounded-lg border border-line px-2 py-1.5 text-sm">
                <option value="owner">Owner</option>
                <option value="staff">Staff</option>
              </select>
              <select value={u.branch_id ?? ""} onChange={(e) => users.save(u.id, { branch_id: e.target.value || null }, "Branch changed.")} className="rounded-lg border border-line px-2 py-1.5 text-sm">
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button onClick={() => setResetFor(u)} className={buttonClass.ghost}>
                Set password
              </button>
              {u.id !== selfId && <Toggle on={u.active} onChange={(active) => users.save(u.id, { active }, active ? "Account turned on." : "Account turned off. They can no longer sign in.")} label="Active" />}
            </li>
          ))}
        </ul>
      </Card>

      {adding && (
        <Modal title="Add a team member" onClose={() => setAdding(false)}>
          <div className="space-y-3">
            <Field label="Name">
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Email (used to sign in)">
              <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role">
                <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })} className={inputClass}>
                  <option value="staff">Staff</option>
                  <option value="owner">Owner</option>
                </select>
              </Field>
              <Field label="Branch">
                <select value={draft.branch_id} onChange={(e) => setDraft({ ...draft, branch_id: e.target.value })} className={inputClass}>
                  <option value="">All branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Temporary password" hint="At least 8 characters. Give it to them in person.">
              <input type="password" autoComplete="new-password" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} className={inputClass} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setAdding(false)} className={buttonClass.ghost}>
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (await users.add({ ...draft, branch_id: draft.branch_id || null, active: true }, "Team member added.")) {
                    setAdding(false);
                    setDraft({ name: "", email: "", role: "staff", branch_id: "", password: "" });
                  }
                }}
                className={buttonClass.primary}
              >
                Add
              </button>
            </div>
          </div>
        </Modal>
      )}
      {resetFor && (
        <Modal title={`New password for ${resetFor.name}`} onClose={() => setResetFor(null)}>
          <div className="space-y-3">
            <Field label="New password" hint="At least 8 characters.">
              <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
            </Field>
            <div className="flex justify-end">
              <button
                onClick={async () => {
                  if (await users.save(resetFor.id, { password: newPassword }, "Password changed.")) {
                    setResetFor(null);
                    setNewPassword("");
                  }
                }}
                className={buttonClass.primary}
              >
                Save password
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- Billing (simulated GCash / Maya) ----------

type Billing = {
  plans: { id: "starter" | "pro"; name: string; price: number; smsIncluded: number; branches: number; features: string[] }[];
  plan: "starter" | "pro";
  usage: { sms: number; branches: number };
  invoices: Invoice[];
};

export function BillingSection({ onSave, notify }: { onSave: Save; notify: Notify }) {
  const [data, setData] = useState<Billing | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [method, setMethod] = useState<"gcash" | "maya">("gcash");
  const load = () => api<Billing>("/api/billing").then(setData);
  useEffect(() => {
    load();
  }, []);

  if (!data) return <p className="text-sm text-muted">Loading…</p>;
  const plan = data.plans.find((p) => p.id === data.plan)!;

  return (
    <div className="space-y-6">
      <SectionIntro title="Subscription">
        How a shop would pay for TrimTime: a monthly plan paid with GCash or Maya. <strong>This is a simulation for the prototype: no real payment is made.</strong>
      </SectionIntro>
      <div className="grid gap-4 md:grid-cols-2">
        {data.plans.map((p) => (
          <div key={p.id} className={`rounded-2xl border p-5 ${p.id === data.plan ? "border-brand bg-brand-soft/40 ring-1 ring-brand" : "border-line bg-surface"}`}>
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-2xl">{p.name}</h3>
              <p className="tabular text-lg font-semibold">
                {peso(p.price)}
                <span className="text-sm font-normal text-muted">/month</span>
              </p>
            </div>
            <p className="mt-1 text-sm text-muted">
              {p.smsIncluded} SMS parts included · up to {p.branches} branch{p.branches > 1 ? "es" : ""}
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {p.features.map((f) => (
                <li key={f}>✓ {f}</li>
              ))}
            </ul>
            {p.id === data.plan ? (
              <p className="mt-4 text-sm font-medium text-brand">Current plan</p>
            ) : (
              <button
                onClick={async () => {
                  await onSave({ plan: p.id });
                  load();
                }}
                className={`${buttonClass.secondary} mt-4`}
              >
                Switch to {p.name}
              </button>
            )}
          </div>
        ))}
      </div>

      <Card title="This month's usage">
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Usage label="SMS parts" used={data.usage.sms} limit={plan.smsIncluded} />
          <Usage label="Branches" used={data.usage.branches} limit={plan.branches} />
        </div>
      </Card>

      <Card title="Invoices">
        <ul className="divide-y divide-line">
          {data.invoices.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <span>
                <span className="font-medium">{inv.period}</span> <span className="text-muted">· {inv.plan} · {peso(inv.amount)}</span>
              </span>
              {inv.status === "paid" ? (
                <span className="text-xs text-muted">
                  Paid via {inv.paid_via === "gcash" ? "GCash" : "Maya"} · {inv.paid_at && fmtDateTime(inv.paid_at)}
                </span>
              ) : (
                <button onClick={() => setPaying(inv)} className={buttonClass.primary}>
                  Pay {peso(inv.amount)}
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {paying && (
        <Modal title={`Pay ${paying.period} invoice`} onClose={() => setPaying(null)}>
          <div className="space-y-4">
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Simulation only. No money is moved and no account details are asked for.</p>
            <div className="grid grid-cols-2 gap-2">
              {(["gcash", "maya"] as const).map((m) => (
                <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border px-4 py-3 text-sm font-medium ${method === m ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                  {m === "gcash" ? "GCash" : "Maya"}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                onClick={async () => {
                  try {
                    await api("/api/billing", "POST", { invoiceId: paying.id, method });
                    notify("Invoice marked as paid (simulated).");
                    setPaying(null);
                    load();
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
                className={buttonClass.primary}
              >
                Simulate payment of {peso(paying.amount)}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  const share = Math.min(1, used / limit);
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular text-muted">
          {used} of {limit}
        </span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-stone-100">
        <div className={`h-2 rounded-full ${used > limit ? "bg-red-600" : "bg-brand"}`} style={{ width: `${share * 100}%` }} />
      </div>
      {used > limit && <p className="mt-1 text-xs text-red-700">Over the plan limit.</p>}
    </div>
  );
}

// ---------- Backup & privacy ----------

export function BackupSection({ notify }: { notify: Notify }) {
  const file = useRef<HTMLInputElement>(null);

  async function restore(f: File) {
    if (!confirm(`Replace ALL current data with the backup "${f.name}"?\n\nEverything entered since that backup will be lost.`)) return;
    try {
      await api("/api/backup", "POST", JSON.parse(await f.text()));
      notify("Backup restored.");
      setTimeout(() => location.reload(), 800);
    } catch (err) {
      notify(err instanceof SyntaxError ? "That file is not a TrimTime backup." : (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <SectionIntro title="Backup">Download everything as one file and keep it somewhere safe (for example, a USB drive or Google Drive). Restore it if something goes wrong.</SectionIntro>
        <Card>
          <div className="flex flex-wrap gap-2 p-5">
            <a href="/api/backup" className={buttonClass.primary}>
              <Download className="size-4" /> Download backup
            </a>
            <button onClick={() => file.current?.click()} className={buttonClass.secondary}>
              <Upload className="size-4" /> Restore from a backup
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          </div>
        </Card>
      </div>
      <div>
        <SectionIntro title="Exports">Spreadsheet files that open in Excel or Google Sheets.</SectionIntro>
        <Card>
          <div className="flex flex-wrap gap-2 p-5">
            {(["appointments", "customers", "messages"] as const).map((k) => (
              <a key={k} href={`/api/export/${k}`} className={buttonClass.secondary}>
                <Download className="size-4" /> {k[0].toUpperCase() + k.slice(1)} (CSV)
              </a>
            ))}
          </div>
        </Card>
      </div>
      <div>
        <SectionIntro title="Data privacy (RA 10173)">
          Customers must tick a consent box before booking, and the date is saved on their profile. They can ask for their data to be erased; the owner does that from the customer&apos;s profile.
        </SectionIntro>
        <Card>
          <div className="space-y-2 p-5 text-sm">
            <p>
              Privacy notice shown to customers:{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-brand hover:underline">
                /privacy
              </Link>
            </p>
            <p className="text-muted">Only the owner can export data, download backups, or erase a customer. Staff accounts can&apos;t.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
