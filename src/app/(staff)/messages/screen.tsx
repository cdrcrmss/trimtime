"use client";

// Every message sent and received, with delivery status, cost, and retry for failed ones.

import { RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { buttonClass, Card, Empty, PageHeader, Toast } from "@/components/ui";
import { api, REFRESH_EVENT } from "@/lib/api-client";
import { fmtDateTime } from "@/lib/time";
import type { Message, MessageKind } from "@/lib/types";

type Row = Message & { customer: { name?: string; code?: string } };

const KIND_LABEL: Record<MessageKind, string> = {
  confirmation: "Confirmation",
  reminder: "Reminder",
  offer: "Waitlist offer",
  waitlist: "Waitlist",
  reply: "Auto-reply",
  deposit: "Deposit",
  change: "Change",
  inbound: "Customer reply",
};

export function MessagesPage() {
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [data, setData] = useState<{ total: number; failed: number; messages: Row[] } | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const q = new URLSearchParams({ ...(status && { status }), ...(kind && { kind }) });
    setData(await api(`/api/messages?${q}`));
  }, [status, kind]);
  useEffect(() => {
    const first = setTimeout(load, 0);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  async function retry(id: string) {
    try {
      const { message } = await api<{ message: Message }>(`/api/messages/${id}/retry`, "POST");
      setToast(message.status === "sent" ? "Sent again successfully." : "Still failing. Check the number or the SMS balance.");
      load();
    } catch (err) {
      setToast((err as Error).message);
    }
  }

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      <PageHeader eyebrow="Messages" title="Message log" description="Every SMS and Messenger message, whether it went through, and what it cost." />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-line bg-surface p-1 text-sm">
          {(
            [
              ["", "All"],
              ["sent", "Sent"],
              ["failed", `Failed${data ? ` (${data.failed})` : ""}`],
              ["received", "Received"],
            ] as const
          ).map(([v, label]) => (
            <button key={v} onClick={() => setStatus(v)} className={`rounded-md px-3 py-1 font-medium ${status === v ? "bg-stone-100" : "text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm">
          <option value="">All types</option>
          {Object.entries(KIND_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        {data && <span className="text-sm text-muted">{data.total} messages{data.total > 200 && " (showing the latest 200)"}</span>}
      </div>

      <Card>
        {!data ? (
          <Empty>Loading…</Empty>
        ) : data.messages.length === 0 ? (
          <Empty>No messages match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">When</th>
                  <th className="px-3 py-3 font-medium">Customer</th>
                  <th className="px-3 py-3 font-medium">Type</th>
                  <th className="px-3 py-3 font-medium">Message</th>
                  <th className="px-3 py-3 font-medium">Channel</th>
                  <th className="px-3 py-3 text-right font-medium">Cost</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.messages.map((m) => (
                  <tr key={m.id} className="align-top">
                    <td className="tabular whitespace-nowrap px-5 py-3 text-muted">{fmtDateTime(m.created_at)}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {m.customer.name ?? "Erased customer"} <span className="text-muted">· {m.customer.code}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">{KIND_LABEL[m.kind]}</td>
                    <td className="min-w-[280px] max-w-md px-3 py-3 text-muted">
                      <p className="line-clamp-2">{m.body}</p>
                      {m.error && <p className="mt-1 text-xs text-red-700">{m.error}</p>}
                    </td>
                    <td className="px-3 py-3 text-muted">{m.channel === "sms" ? `SMS${m.segments > 1 ? ` · ${m.segments} parts` : ""}` : "Messenger"}</td>
                    <td className="tabular px-3 py-3 text-right text-muted">{m.cost ? `₱${m.cost.toFixed(2)}` : "–"}</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {m.status === "failed" ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200">Failed</span>
                          <button onClick={() => retry(m.id)} className={`${buttonClass.ghost} px-2 py-1 text-xs`}>
                            <RotateCw className="size-3" /> Retry
                          </button>
                        </span>
                      ) : m.status === "received" ? (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-200">Received</span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">Sent</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Toast message={toast} />
    </div>
  );
}
