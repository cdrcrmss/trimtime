"use client";

// Customer list with visits, no-shows, notes and loyalty stamps.
// The owner can also erase a customer's data (Data Privacy Act right to erasure).

import { AlertTriangle, Gift, MessageSquareText, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useStaff } from "@/components/staff-context";
import { Avatar, buttonClass, Card, Empty, inputClass, LANGUAGE_LABEL, Modal, PageHeader, SOURCE_LABEL, StatusBadge, Toast } from "@/components/ui";
import { api } from "@/lib/api-client";
import { fmtDay, fmtTime } from "@/lib/time";
import type { AppointmentStatus, Customer, Source } from "@/lib/types";

type Row = Customer & {
  visits: number;
  noShows: number;
  lastVisit: string | null;
  nextAppointment: string | null;
  stamps: number;
  depositRequired: boolean;
};

type Detail = {
  customer: Customer;
  loyalty: { enabled: boolean; visits: number; stamps: number; needed: number; reward: string; rewardReady: boolean };
  messageCount: number;
  history: { id: string; starts_at: string; status: AppointmentStatus; source: Source; service: string; barber: string }[];
};

export function CustomersPage() {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}

function Customers() {
  const router = useRouter();
  const openId = useSearchParams().get("id");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "flagged">("all");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => setRows((await api<{ customers: Row[] }>("/api/customers")).customers), []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? [])
      .filter((r) => filter === "all" || r.noShows > 0)
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.phone ?? "").includes(q) || r.code.toLowerCase().includes(q));
  }, [rows, query, filter]);

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      <PageHeader eyebrow="Customers" title="Customer list" description="Everyone who has booked, with their visits, no-shows and notes. Click a customer for details." />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex w-full max-w-sm items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
          <Search className="size-4 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, number or code" className="w-full bg-transparent outline-none" />
        </label>
        <div className="flex rounded-lg border border-line bg-surface p-1 text-sm">
          {(
            [
              ["all", "All"],
              ["flagged", "Has no-shows"],
            ] as const
          ).map(([v, label]) => (
            <button key={v} onClick={() => setFilter(v)} className={`rounded-md px-3 py-1 font-medium ${filter === v ? "bg-stone-100" : "text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <span className="text-sm text-muted">{list.length} customers</span>
      </div>

      <Card>
        {!rows ? (
          <Empty>Loading…</Empty>
        ) : list.length === 0 ? (
          <Empty>No customers match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-3 py-3 font-medium">Mobile</th>
                  <th className="px-3 py-3 font-medium">Reminders</th>
                  <th className="px-3 py-3 text-right font-medium">Visits</th>
                  <th className="px-3 py-3 text-right font-medium">No-shows</th>
                  <th className="px-3 py-3 font-medium">Last visit</th>
                  <th className="px-3 py-3 font-medium">Next booking</th>
                  <th className="px-5 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((r) => (
                  <tr key={r.id} onClick={() => router.replace(`/customers?id=${r.id}`)} className="cursor-pointer hover:bg-stone-50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.name} size="sm" />
                        <div>
                          <p className="font-medium">{r.name}</p>
                          <p className="text-xs text-muted">{r.code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="tabular px-3 py-3 text-muted">{r.phone ?? "–"}</td>
                    <td className="px-3 py-3 text-muted">
                      {r.channel === "sms" ? "SMS" : "Messenger"} · {LANGUAGE_LABEL[r.language]}
                    </td>
                    <td className="tabular px-3 py-3 text-right">{r.visits}</td>
                    <td className="tabular px-3 py-3 text-right">
                      <span className={r.noShows > 0 ? "font-medium text-red-700" : "text-muted"}>{r.noShows}</span>
                      {r.depositRequired && <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Deposit</span>}
                    </td>
                    <td className="px-3 py-3 text-muted">{r.lastVisit ? fmtDay(r.lastVisit) : "–"}</td>
                    <td className="px-3 py-3 text-muted">{r.nextAppointment ? `${fmtDay(r.nextAppointment)}, ${fmtTime(r.nextAppointment)}` : "–"}</td>
                    <td className="max-w-[220px] truncate px-5 py-3 text-muted">{r.notes || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {openId && (
        <CustomerModal
          id={openId}
          onClose={() => router.replace("/customers")}
          onChanged={(message) => {
            setToast(message);
            load();
          }}
          onErased={() => {
            router.replace("/customers");
            setToast("Customer data erased.");
            load();
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function CustomerModal({ id, onClose, onChanged, onErased }: { id: string; onClose: () => void; onChanged: (m: string) => void; onErased: () => void }) {
  const { user } = useStaff();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const d = await api<Detail>(`/api/customers/${id}`);
    setDetail(d);
    setNotes(d.customer.notes);
  }, [id]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function patch(body: object, message: string) {
    setBusy(true);
    try {
      await api(`/api/customers/${id}`, "PATCH", body);
      await load();
      onChanged(message);
    } catch (err) {
      onChanged((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function erase() {
    if (!detail) return;
    const ok = confirm(
      `Erase all data for ${detail.customer.name}?\n\nThis permanently deletes their profile, ${detail.history.length} appointments and ${detail.messageCount} messages. It cannot be undone.`,
    );
    if (!ok) return;
    await api(`/api/customers/${id}`, "DELETE");
    onErased();
  }

  if (!detail) {
    return (
      <Modal title="Customer" onClose={onClose}>
        <p className="text-sm text-muted">Loading…</p>
      </Modal>
    );
  }
  const { customer: c, loyalty, history } = detail;
  const noShows = history.filter((h) => h.status === "no_show").length;

  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          <span>{c.code}</span>
          <span className="tabular">{c.phone ?? "No mobile number"}</span>
          <span>
            {c.channel === "sms" ? "SMS" : "Messenger"} · {LANGUAGE_LABEL[c.language]}
          </span>
          <span>{c.consent_at ? `Privacy consent ${fmtDay(c.consent_at)}` : "No privacy consent on file"}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Visits" value={loyalty.visits} />
          <Stat label="No-shows" value={noShows} warn={noShows > 0} />
          <div className="rounded-xl border border-brass/30 bg-brass-soft p-3">
            <p className="text-xs text-muted">Loyalty card</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {Array.from({ length: loyalty.needed }, (_, i) => (
                <span key={i} className={`size-3 rounded-full ${i < Math.min(loyalty.stamps, loyalty.needed) ? "bg-brass" : "bg-white ring-1 ring-brass/30"}`} />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              {loyalty.rewardReady ? `${loyalty.reward} ready!` : `${Math.max(0, loyalty.needed - loyalty.stamps)} more visits to a ${loyalty.reward.toLowerCase()}`}
            </p>
          </div>
        </div>

        {loyalty.rewardReady && (
          <button disabled={busy} onClick={() => patch({ redeemReward: true }, `${loyalty.reward} redeemed.`)} className={buttonClass.secondary}>
            <Gift className="size-4" /> Redeem {loyalty.reward.toLowerCase()}
          </button>
        )}
        {noShows >= 2 && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" /> This customer may be asked for a deposit when booking online (see Settings).
          </p>
        )}

        <div>
          <p className="mb-1.5 text-sm font-medium">Notes</p>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} placeholder="Preferences, allergies, anything staff should know" />
          <div className="mt-2 flex justify-end">
            <button disabled={busy || notes === c.notes} onClick={() => patch({ notes }, "Notes saved.")} className={buttonClass.primary}>
              Save notes
            </button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Booking history</p>
          <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {history.length === 0 && <li className="px-4 py-3 text-sm text-muted">No bookings yet.</li>}
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-medium">{fmtDay(h.starts_at)}</span> <span className="text-muted">{fmtTime(h.starts_at)} · {h.service} · {h.barber} · {SOURCE_LABEL[h.source]}</span>
                </span>
                <StatusBadge status={h.status} />
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <Link href={`/phone?customerId=${c.id}`} className={buttonClass.ghost}>
            <MessageSquareText className="size-4" /> Conversation
          </Link>
          {user.role === "owner" && (
            <button onClick={erase} className={buttonClass.danger}>
              <Trash2 className="size-4" /> Erase customer data
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={`tabular mt-1 text-2xl font-semibold ${warn ? "text-red-700" : ""}`}>{value}</p>
    </div>
  );
}
