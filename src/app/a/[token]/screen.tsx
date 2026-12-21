"use client";

// The customer's own booking link (sent in every message). No account needed:
// confirm, cancel, reschedule, pay a deposit, see past visits and the loyalty card.

import { CalendarClock, Check, Wallet, X } from "lucide-react";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/ui";
import { api } from "@/lib/api-client";
import { addDays, fmtDay, fmtTime, fromManila } from "@/lib/time";
import type { AppointmentStatus, Branch, DepositStatus, Service } from "@/lib/types";

type View = {
  now: string;
  shopName: string;
  appointment: { starts_at: string; ends_at: string; status: AppointmentStatus; deposit_status: DepositStatus; deposit_amount: number; branch_id: string; barber_id: string };
  service: Service;
  barber: { id: string; name: string };
  branch: Branch;
  customer: { name: string; code: string };
  canChange: boolean;
  history: { starts_at: string; status: AppointmentStatus; service: string }[];
  loyalty: { enabled: boolean; visits: number; stamps: number; needed: number; reward: string; rewardReady: boolean };
};
type Slot = { starts_at: string; barber_id: string };

export function ManageScreen({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<"none" | "reschedule" | "pay">("none");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setView(await api<View>(`/api/manage/${token}`));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [token]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function act(body: object, message: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/manage/${token}`, "POST", body);
      await load();
      setNotice(message);
      setMode("none");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!view) {
    return <div className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted">{error || "Loading…"}</div>;
  }
  const a = view.appointment;
  const live = a.status === "booked" || a.status === "confirmed";
  const depositDue = a.deposit_status === "pending";

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-6 py-4">
          <span className="grid size-10 place-items-center rounded-xl bg-ink font-display text-xl text-white">{view.shopName[0]}</span>
          <div>
            <p className="font-display text-2xl leading-none">{view.shopName}</p>
            <p className="mt-1 text-xs text-muted">
              {view.branch.name} · {view.branch.address}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-6 py-8">
        <div>
          <p className="text-sm text-muted">Hi {view.customer.name.split(" ")[0]}, here&apos;s your booking</p>
          <h1 className="mt-1 font-display text-4xl leading-tight">
            {fmtDay(a.starts_at)}, {fmtTime(a.starts_at)}
          </h1>
        </div>

        {notice && <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand">{notice}</p>}
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

        <section className="rounded-2xl border border-line bg-surface">
          <dl className="space-y-3 p-5 text-sm">
            <Row label="Status" value={<StatusBadge status={a.status} />} />
            <Row label="Service" value={`${view.service.name} · ₱${view.service.price}`} />
            <Row label="Barber" value={view.barber.name} />
            <Row label="Time" value={`${fmtTime(a.starts_at)} to ${fmtTime(a.ends_at)}`} />
            <Row label="Branch" value={view.branch.name} />
            {a.deposit_amount > 0 && (
              <Row
                label="Deposit"
                value={depositDue ? <span className="font-medium text-amber-700">₱{a.deposit_amount} to pay</span> : a.deposit_status === "paid" || a.deposit_status === "applied" ? `₱${a.deposit_amount} paid` : a.deposit_status}
              />
            )}
          </dl>

          {live && (
            <div className="space-y-2 border-t border-line p-5">
              {depositDue ? (
                <button onClick={() => setMode("pay")} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-hover">
                  <Wallet className="size-4" /> Pay ₱{a.deposit_amount} deposit
                </button>
              ) : (
                a.status === "booked" && (
                  <button disabled={busy} onClick={() => act({ action: "confirm" }, "Thanks! Your booking is confirmed.")} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                    <Check className="size-4" /> I&apos;ll be there
                  </button>
                )
              )}
              {view.canChange ? (
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setMode(mode === "reschedule" ? "none" : "reschedule")} className="flex items-center justify-center gap-2 rounded-xl border border-line py-2.5 text-sm font-medium hover:border-stone-300">
                    <CalendarClock className="size-4" /> Change time
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => confirm("Cancel this booking? The slot will be offered to someone on the waitlist.") && act({ action: "cancel" }, "Your booking is cancelled. Thanks for letting us know!")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-line py-2.5 text-sm font-medium text-red-700 hover:border-red-200 disabled:opacity-50"
                  >
                    <X className="size-4" /> Cancel
                  </button>
                </div>
              ) : (
                <p className="text-center text-xs text-muted">It&apos;s too close to your appointment to change it online. Please call the shop{view.branch.phone && ` at ${view.branch.phone}`}.</p>
              )}
            </div>
          )}
        </section>

        {mode === "pay" && <PayDeposit amount={a.deposit_amount} busy={busy} onPay={(method) => act({ action: "pay_deposit", method }, "Deposit received. Your booking is confirmed!")} onClose={() => setMode("none")} />}
        {mode === "reschedule" && <Reschedule token={token} view={view} busy={busy} onPick={(slot) => act({ action: "reschedule", startsAt: slot.starts_at, barberId: slot.barber_id }, "Done! Your booking was moved. We sent you the new details.")} />}

        {view.loyalty.enabled && (
          <section className="rounded-2xl border border-brass/30 bg-brass-soft p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Loyalty card</h2>
              <span className="text-xs text-muted">
                {Math.min(view.loyalty.stamps, view.loyalty.needed)} / {view.loyalty.needed}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: view.loyalty.needed }, (_, i) => (
                <span key={i} className={`grid aspect-square place-items-center rounded-full text-xs ${i < view.loyalty.stamps ? "bg-brass text-white" : "bg-white text-stone-300 ring-1 ring-brass/30"}`}>
                  {i < view.loyalty.stamps ? "✓" : i + 1}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              {view.loyalty.rewardReady ? `You've earned a ${view.loyalty.reward.toLowerCase()}! Tell the staff on your next visit.` : `${view.loyalty.needed - view.loyalty.stamps} more visits to a ${view.loyalty.reward.toLowerCase()}.`}
            </p>
          </section>
        )}

        {view.history.length > 0 && (
          <section className="rounded-2xl border border-line bg-surface">
            <h2 className="border-b border-line px-5 py-3 text-sm font-semibold">Your past bookings</h2>
            <ul className="divide-y divide-line">
              {view.history.map((h) => (
                <li key={h.starts_at} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span>
                    {fmtDay(h.starts_at)} <span className="text-muted">· {h.service}</span>
                  </span>
                  <StatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-center text-xs text-muted">
          <Link href="/book" className="font-medium text-brand hover:underline">
            Book another visit
          </Link>{" "}
          ·{" "}
          <Link href="/privacy" className="hover:underline">
            Privacy notice
          </Link>
        </p>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function PayDeposit({ amount, busy, onPay, onClose }: { amount: number; busy: boolean; onPay: (method: "gcash" | "maya") => void; onClose: () => void }) {
  const [method, setMethod] = useState<"gcash" | "maya">("gcash");
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Pay ₱{amount} deposit</h2>
        <button onClick={onClose} className="text-xs text-muted hover:text-ink">
          Close
        </button>
      </div>
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Prototype only: this simulates the payment. No money is moved and no account details are asked for.</p>
      <div className="grid grid-cols-2 gap-2">
        {(["gcash", "maya"] as const).map((m) => (
          <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border py-3 text-sm font-semibold ${method === m ? "border-brand ring-1 ring-brand" : "border-line"}`}>
            {m === "gcash" ? "GCash" : "Maya"}
          </button>
        ))}
      </div>
      <button disabled={busy} onClick={() => onPay(method)} className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {busy ? "Processing…" : `Simulate ${method === "gcash" ? "GCash" : "Maya"} payment`}
      </button>
    </section>
  );
}

function Reschedule({ token, view, busy, onPick }: { token: string; view: View; busy: boolean; onPick: (slot: Slot) => void }) {
  const today = fmtIso(view.now);
  const [date, setDate] = useState(fmtIso(view.appointment.starts_at));
  const [barberId, setBarberId] = useState<string>(view.barber.id);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const days = Array.from({ length: 10 }, (_, i) => addDays(today, i));

  useEffect(() => {
    let cancelled = false;
    api<{ slots: Slot[] }>(`/api/manage/${token}/slots?${new URLSearchParams({ date, barberId })}`).then((r) => !cancelled && setSlots(r.slots));
    return () => {
      cancelled = true;
    };
  }, [token, date, barberId]);

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-sm font-semibold">Pick a new time</h2>
      <div className="flex rounded-lg border border-line p-1 text-xs">
        {[
          [view.barber.id, `With ${view.barber.name}`],
          ["any", "Any barber"],
        ].map(([id, label]) => (
          <button key={id} onClick={() => setBarberId(id)} className={`flex-1 rounded-md py-1.5 font-medium ${barberId === id ? "bg-stone-100" : "text-muted"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((d) => {
          const at = fromManila(d, "12:00");
          return (
            <button key={d} onClick={() => setDate(d)} className={`flex w-14 shrink-0 flex-col items-center rounded-xl border py-2 ${d === date ? "border-brand bg-brand text-white" : "border-line"}`}>
              <span className={`text-[10px] uppercase ${d === date ? "text-white/80" : "text-muted"}`}>{at.toLocaleDateString("en-PH", { weekday: "short", timeZone: "Asia/Manila" })}</span>
              <span className="tabular font-semibold">{at.toLocaleDateString("en-PH", { day: "numeric", timeZone: "Asia/Manila" })}</span>
            </button>
          );
        })}
      </div>
      {slots === null ? (
        <p className="text-sm text-muted">Loading times…</p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted">No open times on this day. Try another day{barberId !== "any" && " or any barber"}.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {slots.map((s) => (
            <button key={s.starts_at + s.barber_id} disabled={busy} onClick={() => onPick(s)} className="tabular rounded-lg border border-line py-2 text-sm hover:border-brand disabled:opacity-50">
              {fmtTime(s.starts_at)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** The Manila calendar date (YYYY-MM-DD) of an ISO time. */
function fmtIso(iso: string) {
  return new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}
