"use client";

// Shop & branches, services, barbers with working hours, and days off.

import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass, Card, Empty, Field, inputClass, Toggle } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { Config } from "@/lib/config";
import { fmtDay, fromManila } from "@/lib/time";
import type { Barber, Branch, Service, TimeOff, WorkingHours } from "@/lib/types";
import { type Notify, SectionIntro, useAdmin } from "./shared";

// ---------- Shop & branches ----------

export function ShopSection({ config, onSave, notify }: { config: Config; onSave: (patch: Partial<Config>) => Promise<void>; notify: Notify }) {
  const [shopName, setShopName] = useState(config.shopName);
  const [goLive, setGoLive] = useState(config.goLiveDate);
  const branches = useAdmin<Branch>("branches", notify);
  const [draft, setDraft] = useState({ name: "", address: "", phone: "" });

  return (
    <div className="space-y-6">
      <Card>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Shop name" hint="Shown on the booking page and in every message.">
            <input value={shopName} onChange={(e) => setShopName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="TrimTime go-live date" hint="Reports compare no-shows before and after this day.">
            <input type="date" value={goLive} onChange={(e) => setGoLive(e.target.value)} className={inputClass} />
          </Field>
          <div className="sm:col-span-2">
            <button onClick={() => onSave({ shopName, goLiveDate: goLive })} className={buttonClass.primary}>
              Save
            </button>
          </div>
        </div>
      </Card>

      <div>
        <SectionIntro title="Branches">Each branch has its own barbers and schedule. Customers pick a branch when booking.</SectionIntro>
        <Card>
          <ul className="divide-y divide-line">
            {branches.rows?.map((b) => (
              <BranchRow key={b.id} branch={b} onSave={(body) => branches.save(b.id, body)} />
            ))}
          </ul>
          <div className="grid gap-2 border-t border-line bg-stone-50/60 p-4 sm:grid-cols-[1fr_1.5fr_1fr_auto]">
            <input placeholder="New branch name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />
            <input placeholder="Address" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className={inputClass} />
            <input placeholder="Phone" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={inputClass} />
            <button
              onClick={async () => (await branches.add({ ...draft, active: true }, "Branch added. Add barbers to it next.")) && setDraft({ name: "", address: "", phone: "" })}
              className={buttonClass.secondary}
            >
              <Plus className="size-4" /> Add
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function BranchRow({ branch, onSave }: { branch: Branch; onSave: (body: object) => void }) {
  const [v, setV] = useState(branch);
  const dirty = v.name !== branch.name || v.address !== branch.address || v.phone !== branch.phone;
  return (
    <li className="grid items-center gap-2 p-4 sm:grid-cols-[1fr_1.5fr_1fr_auto_auto]">
      <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} aria-label="Branch name" />
      <input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} className={inputClass} aria-label="Address" />
      <input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} className={inputClass} aria-label="Phone" />
      <Toggle on={branch.active} onChange={(active) => onSave({ active })} label="Open" />
      <button disabled={!dirty} onClick={() => onSave({ name: v.name, address: v.address, phone: v.phone })} className={buttonClass.primary}>
        Save
      </button>
    </li>
  );
}

// ---------- Services ----------

export function ServicesSection({ notify }: { notify: Notify }) {
  const services = useAdmin<Service>("services", notify);
  const [draft, setDraft] = useState({ name: "", duration_min: "30", price: "" });
  return (
    <div>
      <SectionIntro title="Services">The length sets how much of the barber&apos;s time a booking takes. Turned-off services disappear from the booking page; past bookings keep them.</SectionIntro>
      <Card>
        <div className="hidden grid-cols-[1fr_120px_120px_auto_auto] gap-2 border-b border-line px-4 py-2 text-xs text-muted sm:grid">
          <span>Name</span>
          <span>Minutes</span>
          <span>Price (₱)</span>
          <span />
          <span />
        </div>
        <ul className="divide-y divide-line">
          {services.rows?.map((s) => (
            <ServiceRow key={s.id} service={s} onSave={(body) => services.save(s.id, body)} />
          ))}
        </ul>
        <div className="grid gap-2 border-t border-line bg-stone-50/60 p-4 sm:grid-cols-[1fr_120px_120px_auto]">
          <input placeholder="New service" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />
          <input type="number" placeholder="Minutes" value={draft.duration_min} onChange={(e) => setDraft({ ...draft, duration_min: e.target.value })} className={inputClass} />
          <input type="number" placeholder="Price" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className={inputClass} />
          <button
            onClick={async () => (await services.add({ name: draft.name, duration_min: Number(draft.duration_min), price: Number(draft.price), active: true }, "Service added.")) && setDraft({ name: "", duration_min: "30", price: "" })}
            className={buttonClass.secondary}
          >
            <Plus className="size-4" /> Add
          </button>
        </div>
      </Card>
    </div>
  );
}

function ServiceRow({ service, onSave }: { service: Service; onSave: (body: object) => void }) {
  const [v, setV] = useState({ name: service.name, duration_min: String(service.duration_min), price: String(service.price) });
  const dirty = v.name !== service.name || Number(v.duration_min) !== service.duration_min || Number(v.price) !== service.price;
  return (
    <li className="grid items-center gap-2 p-4 sm:grid-cols-[1fr_120px_120px_auto_auto]">
      <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} aria-label="Service name" />
      <input type="number" value={v.duration_min} onChange={(e) => setV({ ...v, duration_min: e.target.value })} className={inputClass} aria-label="Minutes" />
      <input type="number" value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} className={inputClass} aria-label="Price" />
      <Toggle on={service.active} onChange={(active) => onSave({ active })} label="Offered" />
      <button disabled={!dirty} onClick={() => onSave({ name: v.name, duration_min: Number(v.duration_min), price: Number(v.price) })} className={buttonClass.primary}>
        Save
      </button>
    </li>
  );
}

// ---------- Barbers & working hours ----------

const WEEK = [
  ["1", "Mon"],
  ["2", "Tue"],
  ["3", "Wed"],
  ["4", "Thu"],
  ["5", "Fri"],
  ["6", "Sat"],
  ["0", "Sun"],
] as const;

const DEFAULT_HOURS: WorkingHours = Object.fromEntries(WEEK.map(([d]) => [d, d === "0" ? null : { start: "10:00", end: "19:00" }]));

export function BarbersSection({ notify }: { notify: Notify }) {
  const barbers = useAdmin<Barber>("barbers", notify);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    api<{ rows: Branch[] }>("/api/admin/branches").then((r) => setBranches(r.rows));
  }, []);

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <SectionIntro title="Barbers and working hours">Customers can only book a barber during their hours. A day with no hours is a regular rest day.</SectionIntro>
        <button onClick={() => setAdding(true)} className={`${buttonClass.secondary} mb-4`}>
          <Plus className="size-4" /> Add barber
        </button>
      </div>
      <div className="space-y-4">
        {adding && (
          <BarberCard
            barber={{ id: "", name: "", specialty: "", branch_id: branches[0]?.id ?? "", working_hours: DEFAULT_HOURS, active: true }}
            branches={branches}
            onSave={async (body) => (await barbers.add(body, "Barber added.")) && setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        )}
        {barbers.rows?.map((b) => (
          <BarberCard key={b.id} barber={b} branches={branches} onSave={(body) => barbers.save(b.id, body, "Barber saved.")} />
        ))}
      </div>
    </div>
  );
}

function BarberCard({ barber, branches, onSave, onCancel }: { barber: Barber; branches: Branch[]; onSave: (body: object) => void; onCancel?: () => void }) {
  const [v, setV] = useState(barber);
  const setDay = (d: string, value: { start: string; end: string } | null) => setV({ ...v, working_hours: { ...v.working_hours, [d]: value } });
  return (
    <Card className={barber.active ? "" : "opacity-70"}>
      <div className="grid gap-3 p-5 sm:grid-cols-3">
        <Field label="Name">
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Specialty">
          <input value={v.specialty} onChange={(e) => setV({ ...v, specialty: e.target.value })} className={inputClass} placeholder="Fades, beard work…" />
        </Field>
        <Field label="Branch">
          <select value={v.branch_id} onChange={(e) => setV({ ...v, branch_id: e.target.value })} className={inputClass}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-2 border-t border-line px-5 py-4 sm:grid-cols-7">
        {WEEK.map(([d, label]) => {
          const h = v.working_hours[d];
          return (
            <div key={d} className={`rounded-lg border p-2 text-xs ${h ? "border-line" : "border-dashed border-stone-300 bg-stone-50"}`}>
              <label className="mb-1.5 flex items-center justify-between font-medium">
                {label}
                <input type="checkbox" checked={!!h} onChange={(e) => setDay(d, e.target.checked ? { start: "10:00", end: "19:00" } : null)} className="accent-[var(--color-brand)]" />
              </label>
              {h ? (
                <div className="space-y-1">
                  <input type="time" value={h.start} onChange={(e) => setDay(d, { ...h, start: e.target.value })} className="w-full rounded border border-line px-1 py-0.5" aria-label={`${label} start`} />
                  <input type="time" value={h.end} onChange={(e) => setDay(d, { ...h, end: e.target.value })} className="w-full rounded border border-line px-1 py-0.5" aria-label={`${label} end`} />
                </div>
              ) : (
                <p className="py-3 text-center text-muted">Rest day</p>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-3">
        {barber.id ? <Toggle on={v.active} onChange={(active) => setV({ ...v, active })} label="Taking bookings" /> : <span />}
        <div className="flex gap-2">
          {onCancel && (
            <button onClick={onCancel} className={buttonClass.ghost}>
              Cancel
            </button>
          )}
          <button
            onClick={() => onSave({ name: v.name, specialty: v.specialty, branch_id: v.branch_id, working_hours: v.working_hours, active: v.active })}
            className={buttonClass.primary}
          >
            Save
          </button>
        </div>
      </div>
    </Card>
  );
}

// ---------- Days off and holidays ----------

export function TimeOffSection({ today, notify }: { today: string; notify: Notify }) {
  const timeOff = useAdmin<TimeOff>("time_off", notify);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [draft, setDraft] = useState({ date: today, scope: "all", reason: "" });
  useEffect(() => {
    api<{ rows: Branch[] }>("/api/admin/branches").then((r) => setBranches(r.rows));
    api<{ rows: Barber[] }>("/api/admin/barbers").then((r) => setBarbers(r.rows));
  }, []);

  const who = (t: TimeOff) =>
    t.barber_id ? barbers.find((b) => b.id === t.barber_id)?.name ?? "A barber" : t.branch_id ? `${branches.find((b) => b.id === t.branch_id)?.name ?? ""} branch` : "Whole shop";
  const upcoming = (timeOff.rows ?? []).filter((t) => t.date >= today).sort((a, b) => a.date.localeCompare(b.date));

  async function add() {
    const [kind, id] = draft.scope.split(":");
    const ok = await timeOff.add({ date: draft.date, reason: draft.reason, barber_id: kind === "barber" ? id : null, branch_id: kind === "branch" ? id : null }, "Day off added. No one can book it now.");
    if (ok) setDraft({ ...draft, reason: "" });
  }

  return (
    <div>
      <SectionIntro title="Days off and holidays">
        Block a whole day for the shop, one branch, or one barber. Existing bookings on that day are not cancelled automatically; check the schedule and move them.
      </SectionIntro>
      <Card>
        <div className="grid gap-2 border-b border-line bg-stone-50/60 p-4 sm:grid-cols-[160px_1fr_1fr_auto]">
          <input type="date" value={draft.date} min={today} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={inputClass} />
          <select value={draft.scope} onChange={(e) => setDraft({ ...draft, scope: e.target.value })} className={inputClass}>
            <option value="all">Whole shop (all branches)</option>
            {branches.map((b) => (
              <option key={b.id} value={`branch:${b.id}`}>
                {b.name} branch only
              </option>
            ))}
            {barbers.map((b) => (
              <option key={b.id} value={`barber:${b.id}`}>
                {b.name} only
              </option>
            ))}
          </select>
          <input placeholder="Reason (e.g. Holiday, Seminar)" value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} className={inputClass} />
          <button onClick={add} className={buttonClass.primary}>
            <Plus className="size-4" /> Block day
          </button>
        </div>
        {upcoming.length === 0 ? (
          <Empty>No upcoming days off.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium">{fmtDay(fromManila(t.date, "12:00"))}</span> <span className="text-muted">· {who(t)} · {t.reason}</span>
                </span>
                <button onClick={() => timeOff.remove(t.id, "Day off removed.")} className={buttonClass.danger} aria-label="Remove">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
