"use client";

// Staff adds a walk-in (customer is in the shop now) or a phone-in booking.

import { useEffect, useMemo, useState } from "react";
import { buttonClass, Field, inputClass, LANGUAGE_LABEL, Modal } from "@/components/ui";
import { api } from "@/lib/api-client";
import { fmtTime } from "@/lib/time";
import type { Barber, Channel, Customer, Language, Service } from "@/lib/types";

type Slot = { starts_at: string; barber_id: string };

export function NewBookingModal({
  branchId,
  defaultDate,
  onClose,
  onSaved,
}: {
  branchId: string;
  defaultDate: string;
  isOwner: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [type, setType] = useState<"walk_in" | "phone">("walk_in");
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<Channel>("sms");
  const [language, setLanguage] = useState<Language>("tl");
  const [serviceId, setServiceId] = useState("");
  const [barberId, setBarberId] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [startsAt, setStartsAt] = useState("now");
  const [sendText, setSendText] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ rows: Service[] }>("/api/admin/services"),
      api<{ rows: Barber[] }>("/api/admin/barbers"),
      api<{ customers: Customer[] }>("/api/customers"),
    ]).then(([s, b, c]) => {
      const activeServices = s.rows.filter((x) => x.active);
      const branchBarbers = b.rows.filter((x) => x.active && x.branch_id === branchId);
      setServices(activeServices);
      setBarbers(branchBarbers);
      setCustomers(c.customers);
      setServiceId(activeServices[0]?.id ?? "");
      setBarberId(branchBarbers[0]?.id ?? "");
    });
  }, [branchId]);

  // Phone-in: show the open times for the chosen day.
  useEffect(() => {
    if (type !== "phone" || !serviceId || !barberId) return;
    let cancelled = false;
    api<{ slots: Slot[] }>(`/api/slots?${new URLSearchParams({ branchId, date, serviceId, barberId })}`).then((r) => {
      if (cancelled) return;
      setSlots(r.slots);
      setStartsAt(r.slots[0]?.starts_at ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, [type, branchId, date, serviceId, barberId]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? "").includes(q) || c.code.toLowerCase() === q).slice(0, 5);
  }, [search, customers]);
  const chosen = customers.find((c) => c.id === customerId);

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api("/api/staff/bookings", "POST", {
        type,
        customerId: customerId ?? undefined,
        name,
        phone,
        channel,
        language,
        serviceId,
        barberId,
        startsAt: type === "walk_in" ? "now" : startsAt,
        sendText,
      });
      onSaved(type === "walk_in" ? "Walk-in added to the schedule." : "Phone-in booking saved.");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="New booking" onClose={onClose} wide>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["walk_in", "Walk-in", "The customer is here now"],
              ["phone", "Phone-in", "The customer called or messaged"],
            ] as const
          ).map(([value, label, hint]) => (
            <button
              key={value}
              onClick={() => {
                setType(value);
                setSendText(value === "phone");
              }}
              className={`rounded-xl border px-4 py-3 text-left text-sm ${type === value ? "border-brand bg-brand-soft/60 ring-1 ring-brand" : "border-line hover:border-stone-300"}`}
            >
              <span className="block font-medium">{label}</span>
              <span className="text-xs text-muted">{hint}</span>
            </button>
          ))}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium">Customer</p>
          {chosen ? (
            <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
              <span>
                <span className="font-medium">{chosen.name}</span> <span className="text-muted">· {chosen.code} · {chosen.phone ?? "no number"}</span>
              </span>
              <button onClick={() => setCustomerId(null)} className="text-xs font-medium text-brand hover:underline">
                Change
              </button>
            </div>
          ) : (
            <>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a returning customer by name or number" className={inputClass} />
              {matches.length > 0 && (
                <ul className="mt-1 divide-y divide-line rounded-lg border border-line">
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => setCustomerId(c.id)} className="w-full px-3 py-2 text-left text-sm hover:bg-stone-50">
                        {c.name} <span className="text-muted">· {c.code} · {c.phone ?? "no number"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="my-3 text-xs text-muted">Or a new customer:</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name">
                  <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Mobile number" hint={type === "walk_in" ? "Optional for walk-ins" : undefined}>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="0917 123 4567" />
                </Field>
                <Field label="Messages by">
                  <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className={inputClass}>
                    <option value="sms">SMS</option>
                    <option value="messenger">Messenger</option>
                  </select>
                </Field>
                <Field label="Language">
                  <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={inputClass}>
                    {Object.entries(LANGUAGE_LABEL).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Service">
            <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputClass}>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.duration_min} min · ₱{s.price}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Barber">
            <select value={barberId} onChange={(e) => setBarberId(e.target.value)} className={inputClass}>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {type === "walk_in" ? (
          <p className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-muted">Starts now, if the barber is free.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Day">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Time">
              <select value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputClass} disabled={slots.length === 0}>
                {slots.length === 0 && <option value="">No open times</option>}
                {slots.map((s) => (
                  <option key={s.starts_at} value={s.starts_at}>
                    {fmtTime(s.starts_at)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sendText} onChange={(e) => setSendText(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />
          Send a confirmation message with the manage link
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className={buttonClass.ghost}>
            Cancel
          </button>
          <button onClick={save} disabled={busy || (!customerId && !name.trim()) || (type === "phone" && !startsAt)} className={buttonClass.primary}>
            {busy ? "Saving…" : "Save booking"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
