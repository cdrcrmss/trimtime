"use client";

// Feature 1: online booking (no account needed: just a name and mobile number).
// Acceptance criterion: a customer finishes a booking in under 60 seconds, and a taken
// slot can never be booked twice. The page times each booking for user testing.

import { Check, Clock, MapPin, MessageCircle, Smartphone, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar, LANGUAGE_LABEL, peso } from "@/components/ui";
import { api } from "@/lib/api-client";
import { addDays, fmtDay, fmtTime, fromManila, HOUR } from "@/lib/time";
import type { Branch, Channel, Language, Service } from "@/lib/types";

type Slot = { starts_at: string; barber_id: string };
type CatalogBarber = { id: string; name: string; specialty: string; branch_id: string };
type Catalog = { shopName: string; branches: Branch[]; services: Service[]; barbers: CatalogBarber[]; today: string };
type Done = { kind: "booked" | "waitlist"; customerId: string; seconds: number; when: string; manageToken?: string; depositRequired?: boolean };

/** Hour of the day in Manila, used to group times into morning / afternoon / evening. */
const manilaHour = (iso: string) => new Date(new Date(iso).getTime() + 8 * HOUR).getUTCHours();
const GROUPS = [
  { label: "Morning", test: (h: number) => h < 12 },
  { label: "Afternoon", test: (h: number) => h >= 12 && h < 17 },
  { label: "Evening", test: (h: number) => h >= 17 },
];

export default function BookPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [branchId, setBranchId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [barberId, setBarberId] = useState("any");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<Channel>("sms");
  const [language, setLanguage] = useState<Language>("tl");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const startedAt = useRef<number | null>(null);
  const pickedDay = useRef(false); // true once the customer chooses a day themselves

  useEffect(() => {
    api<Catalog>("/api/catalog").then((c) => {
      setCatalog(c);
      setBranchId(c.branches[0]?.id ?? "");
      setServiceId(c.services[0]?.id ?? "");
      setDate(c.today);
    });
  }, []);

  const today = catalog?.today;
  useEffect(() => {
    if (!serviceId || !date || !branchId) return;
    let cancelled = false;
    const q = new URLSearchParams({ branchId, date, serviceId, barberId });
    api<{ slots: Slot[] }>(`/api/slots?${q}`).then((r) => {
      if (cancelled) return;
      // If today has no times left (e.g. after closing), open on tomorrow instead.
      if (r.slots.length === 0 && !pickedDay.current && date === today) {
        setDate(addDays(date, 1));
        return;
      }
      setSlots(r.slots);
      setSlot(null);
    });
    return () => {
      cancelled = true;
    };
  }, [branchId, serviceId, barberId, date, today]);

  function touch() {
    startedAt.current ??= Date.now();
  }

  async function submit(kind: "booked" | "waitlist") {
    setError("");
    setBusy(true);
    try {
      const details = { branchId, serviceId, barberId, name, phone, channel, language, consent };
      const result =
        kind === "booked"
          ? await api<{ customerId: string; manageToken: string; depositRequired: boolean }>("/api/bookings", "POST", { ...details, startsAt: slot!.starts_at })
          : await api<{ customerId: string }>("/api/waitlist", "POST", { ...details, date });
      const seconds = Math.round((Date.now() - (startedAt.current ?? Date.now())) / 1000);
      const when = kind === "booked" ? `${fmtDay(slot!.starts_at)}, ${fmtTime(slot!.starts_at)}` : fmtDay(fromManila(date, "12:00"));
      setDone({ kind, seconds, when, ...result });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    startedAt.current = null;
    pickedDay.current = false;
    setDone(null);
    setSlot(null);
    setName("");
    setPhone("");
    setConsent(false);
    if (catalog) setDate(catalog.today);
  }

  if (!catalog) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;
  }

  const service = catalog.services.find((s) => s.id === serviceId);
  const branch = catalog.branches.find((b) => b.id === branchId);
  const branchBarbers = catalog.barbers.filter((b) => b.branch_id === branchId);
  const barberName = barberId === "any" ? "Any available barber" : catalog.barbers.find((b) => b.id === barberId)?.name;
  const assignedBarber = slot && catalog.barbers.find((b) => b.id === slot.barber_id)?.name;
  const days = Array.from({ length: 7 }, (_, i) => addDays(catalog.today, i));
  const noTimes = slots !== null && slots.length === 0;
  const canSubmit = Boolean(name.trim() && phone.trim() && consent && (slot || noTimes) && !busy);

  return (
    <div className="min-h-screen" onPointerDown={touch} onKeyDown={touch}>
      <ShopHeader name={catalog.shopName} branch={branch} />

      {done ? (
        <Confirmation done={done} service={service} shopName={catalog.shopName} onAgain={reset} />
      ) : (
        <main className="mx-auto grid max-w-5xl gap-8 px-6 py-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-8">
            {catalog.branches.length > 1 && (
              <Section title="Choose a branch">
                <div className="grid gap-2 sm:grid-cols-2">
                  {catalog.branches.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        setBranchId(b.id);
                        setBarberId("any");
                      }}
                      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                        b.id === branchId ? "border-brand bg-brand-soft/60 ring-1 ring-brand" : "border-line bg-surface hover:border-stone-300"
                      }`}
                    >
                      <Radio on={b.id === branchId} />
                      <span>
                        <span className="block font-medium">{b.name}</span>
                        <span className="text-xs text-muted">{b.address}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Section>
            )}

            <Section title="Choose a service">
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {catalog.services.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setServiceId(s.id)}
                    className={`flex w-full items-center gap-4 px-4 py-3.5 text-left transition ${s.id === serviceId ? "bg-brand-soft/60" : "hover:bg-stone-50"}`}
                  >
                    <Radio on={s.id === serviceId} />
                    <span className="flex-1">
                      <span className="block font-medium">{s.name}</span>
                      <span className="flex items-center gap-1 text-xs text-muted">
                        <Clock className="size-3" /> {s.duration_min} min
                      </span>
                    </span>
                    <span className="tabular font-medium">{peso(s.price)}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Choose a barber">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[{ id: "any", name: "Any barber", specialty: "First free" }, ...branchBarbers].map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBarberId(b.id)}
                    className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-sm transition ${
                      b.id === barberId ? "border-brand bg-brand-soft/60 ring-1 ring-brand" : "border-line bg-surface hover:border-stone-300"
                    }`}
                  >
                    {b.id === "any" ? (
                      <span className="grid size-12 place-items-center rounded-full border border-dashed border-stone-300 text-muted">?</span>
                    ) : (
                      <Avatar name={b.name} size="lg" tone={b.id === barberId ? "brand" : "neutral"} />
                    )}
                    <span className="font-medium">{b.name}</span>
                    <span className="-mt-1.5 text-center text-[11px] text-muted">{b.specialty}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Pick a day and time">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {days.map((d) => {
                  const at = fromManila(d, "12:00");
                  const active = d === date;
                  return (
                    <button
                      key={d}
                      onClick={() => {
                        pickedDay.current = true;
                        setDate(d);
                      }}
                      className={`flex w-16 shrink-0 flex-col items-center rounded-xl border py-2.5 transition ${
                        active ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-stone-300"
                      }`}
                    >
                      <span className={`text-[11px] uppercase tracking-wide ${active ? "text-white/80" : "text-muted"}`}>
                        {d === catalog.today ? "Today" : at.toLocaleDateString("en-PH", { weekday: "short", timeZone: "Asia/Manila" })}
                      </span>
                      <span className="tabular text-lg font-semibold">{at.toLocaleDateString("en-PH", { day: "numeric", timeZone: "Asia/Manila" })}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                {slots === null ? (
                  <p className="text-sm text-muted">Loading times…</p>
                ) : noTimes ? (
                  <div className="rounded-xl border border-brass/30 bg-brass-soft p-4 text-sm">
                    <p className="font-medium text-ink">No open times on this day</p>
                    <p className="mt-1 text-muted">
                      Join the waitlist. If someone cancels, we&apos;ll text you right away, and the first person to reply YES gets the slot.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {GROUPS.map((g) => {
                      const list = slots.filter((s) => g.test(manilaHour(s.starts_at)));
                      if (list.length === 0) return null;
                      return (
                        <div key={g.label}>
                          <p className="mb-2 text-xs font-medium text-muted">{g.label}</p>
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {list.map((s) => {
                              const active = slot?.starts_at === s.starts_at;
                              return (
                                <button
                                  key={s.starts_at}
                                  onClick={() => setSlot(s)}
                                  className={`tabular rounded-lg border py-2 text-sm transition ${
                                    active ? "border-brand bg-brand font-medium text-white" : "border-line bg-surface hover:border-brand"
                                  }`}
                                >
                                  {fmtTime(s.starts_at)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Section>

            <Section title="Your details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" value={name} onChange={setName} placeholder="Juan Dela Cruz" />
                <Field label="Mobile number" value={phone} onChange={setPhone} placeholder="0917 123 4567" type="tel" />
              </div>
              <p className="mb-2 mt-5 text-sm font-medium">Send my reminders by</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["sms", "SMS", Smartphone],
                    ["messenger", "Messenger", MessageCircle],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    onClick={() => setChannel(value)}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                      channel === value ? "border-brand bg-brand-soft/60 ring-1 ring-brand" : "border-line bg-surface hover:border-stone-300"
                    }`}
                  >
                    <Icon className="size-4 text-brand" /> {label}
                  </button>
                ))}
              </div>
              <p className="mb-2 mt-5 text-sm font-medium">Message language</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(LANGUAGE_LABEL) as Language[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLanguage(l)}
                    className={`rounded-xl border px-4 py-2.5 text-sm transition ${
                      language === l ? "border-brand bg-brand-soft/60 ring-1 ring-brand" : "border-line bg-surface hover:border-stone-300"
                    }`}
                  >
                    {LANGUAGE_LABEL[l]}
                  </button>
                ))}
              </div>
              <label className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand)]" />
                <span className="text-muted">
                  I agree that {catalog.shopName} may use my name and mobile number to manage my booking and send me reminders, as explained in the{" "}
                  <Link href="/privacy" target="_blank" className="font-medium text-brand underline">
                    privacy notice
                  </Link>{" "}
                  (Data Privacy Act of 2012).
                </span>
              </label>
            </Section>
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="font-display text-2xl">Your booking</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <Row label="Service" value={service?.name} />
                <Row label="Barber" value={assignedBarber ?? barberName} />
                <Row
                  label="When"
                  value={slot ? `${fmtDay(slot.starts_at)}, ${fmtTime(slot.starts_at)}` : noTimes ? "Waitlist" : "Pick a time"}
                  muted={!slot && !noTimes}
                />
                <Row label="Duration" value={service && `${service.duration_min} min`} />
              </dl>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                <span className="text-sm text-muted">Pay at the shop</span>
                <span className="tabular text-xl font-semibold">{service ? peso(service.price) : "–"}</span>
              </div>

              {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

              <button
                disabled={!canSubmit}
                onClick={() => submit(noTimes ? "waitlist" : "booked")}
                className={`mt-5 w-full rounded-xl py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  noTimes ? "bg-brass hover:brightness-95" : "bg-brand hover:bg-brand-hover"
                }`}
              >
                {busy ? "Sending…" : noTimes ? "Join the waitlist" : "Confirm booking"}
              </button>
              <p className="mt-3 text-center text-xs leading-relaxed text-muted">
                We&apos;ll text you to confirm. Can&apos;t make it? Just reply NO so someone else can take the slot.
              </p>
            </div>
          </aside>
        </main>
      )}
    </div>
  );
}

function ShopHeader({ name, branch }: { name: string; branch?: Branch }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="flex items-center gap-4">
          <span className="grid size-12 place-items-center rounded-xl bg-ink font-display text-2xl text-white">{name[0]}</span>
          <div>
            <h1 className="font-display text-3xl leading-none">{name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" /> {branch ? `${branch.name} · ${branch.address}` : "Metro Manila"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" /> Hours vary by barber
              </span>
            </p>
          </div>
        </div>
        <span className="text-xs text-muted">
          Bookings by <span className="font-display text-sm text-ink">TrimTime</span>
        </span>
      </div>
    </header>
  );
}

function Confirmation({ done, service, shopName, onAgain }: { done: Done; service?: Service; shopName: string; onAgain: () => void }) {
  const booked = done.kind === "booked";
  if (done.depositRequired) {
    return (
      <main className="mx-auto max-w-md px-6 py-16 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-amber-50 text-amber-700">
          <Wallet className="size-7" />
        </span>
        <h2 className="mt-5 font-display text-4xl">One more step</h2>
        <p className="mt-3 text-muted">
          Your {service?.name.toLowerCase()} on {done.when} is reserved. Because of missed appointments before, a small deposit is needed to keep it. It counts toward your bill.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={`/a/${done.manageToken}`} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Pay deposit with GCash or Maya
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted">We also texted you the link.</p>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      <span className={`mx-auto grid size-14 place-items-center rounded-full ${booked ? "bg-brand-soft text-brand" : "bg-brass-soft text-brass"}`}>
        <Check className="size-7" />
      </span>
      <h2 className="mt-5 font-display text-4xl">{booked ? "You're booked" : "You're on the waitlist"}</h2>
      <p className="mt-3 text-muted">
        {booked
          ? `${service?.name} at ${shopName}, ${done.when}. Check your phone and reply YES to confirm.`
          : `We'll text you the moment a slot opens on ${done.when}. The first person to reply YES gets it.`}
      </p>
      <p className="tabular mt-4 text-xs text-muted">Completed in {done.seconds} seconds</p>
      <div className="mt-8 flex justify-center gap-3">
        {done.manageToken ? (
          <Link href={`/a/${done.manageToken}`} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            View or change booking
          </Link>
        ) : (
          <Link href={`/phone?customerId=${done.customerId}`} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Open the customer&apos;s phone
          </Link>
        )}
        <button onClick={onAgain} className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:border-stone-300">
          Make another booking
        </button>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-brand" : "border-stone-300"}`}>
      {on && <span className="size-2.5 rounded-full bg-brand" />}
    </span>
  );
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string }) {
  return (
    <label className="block text-sm font-medium">
      {props.label}
      <input
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 font-normal outline-none transition placeholder:text-stone-400 focus:border-brand focus:ring-2 focus:ring-brand/15"
      />
    </label>
  );
}

function Row({ label, value, muted }: { label: string; value?: string | null; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right font-medium ${muted ? "text-stone-400" : ""}`}>{value ?? "–"}</dd>
    </div>
  );
}
