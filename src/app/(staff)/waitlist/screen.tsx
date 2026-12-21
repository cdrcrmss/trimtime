"use client";

// Everyone waiting for a slot. When an appointment is cancelled, matching people
// get a text offer automatically; the first to reply YES gets the slot.

import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useStaff } from "@/components/staff-context";
import { Avatar, buttonClass, Card, Empty, PageHeader, Toast } from "@/components/ui";
import { api, REFRESH_EVENT } from "@/lib/api-client";
import { fmtDateTime, fmtDay, fromManila } from "@/lib/time";

type Entry = {
  id: string;
  date: string;
  status: "waiting" | "filled" | "removed";
  created_at: string;
  customer: { name?: string; code?: string; phone?: string | null };
  service?: string;
  barber: string | null;
  offers: number;
};

export function WaitlistPage() {
  const { branchId, branches } = useStaff();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => setEntries((await api<{ entries: Entry[] }>(`/api/staff/waitlist?branchId=${branchId}`)).entries), [branchId]);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 8000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  async function removeEntry(e: Entry) {
    if (!confirm(`Take ${e.customer.name} off the waitlist?`)) return;
    await api(`/api/staff/waitlist/${e.id}`, "DELETE");
    setToast("Removed from the waitlist.");
    load();
  }

  const days = [...new Set((entries ?? []).map((e) => e.date))];

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      <PageHeader
        eyebrow={`Waitlist · ${branches.find((b) => b.id === branchId)?.name} branch`}
        title="Self-filling waitlist"
        description="Customers join when a day is full. When someone cancels, the slot is texted to matching people here, and the first YES gets it. No calls needed."
      />
      {!entries ? (
        <Card>
          <Empty>Loading…</Empty>
        </Card>
      ) : entries.length === 0 ? (
        <Card>
          <Empty>No one is on the waitlist. Customers can join from the booking page when a day is full.</Empty>
        </Card>
      ) : (
        days.map((d) => (
          <Card key={d} title={fmtDay(fromManila(d, "12:00"))} actions={<span className="text-xs text-muted">{entries.filter((e) => e.date === d && e.status === "waiting").length} waiting</span>}>
            <ul className="divide-y divide-line">
              {entries
                .filter((e) => e.date === d)
                .map((e, i) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                    <span className="tabular w-5 text-sm text-muted">{i + 1}</span>
                    <Avatar name={e.customer.name ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {e.customer.name} <span className="font-normal text-muted">· {e.customer.code}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {e.service} · {e.barber ?? "any barber"} · joined {fmtDateTime(e.created_at)}
                      </p>
                    </div>
                    <span className="text-xs text-muted">
                      {e.offers} offer{e.offers === 1 ? "" : "s"} sent
                    </span>
                    {e.status === "filled" ? (
                      <span className="rounded-full bg-brass-soft px-2.5 py-0.5 text-xs font-medium text-brass">Got a slot</span>
                    ) : (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">Waiting</span>
                    )}
                    {e.status === "waiting" && (
                      <button onClick={() => removeEntry(e)} className={buttonClass.danger} aria-label="Remove">
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </Card>
        ))
      )}
      <Toast message={toast} />
    </div>
  );
}
