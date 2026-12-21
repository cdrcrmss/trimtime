"use client";

// The phone simulator: each customer's phone, showing the SMS or Messenger messages
// the shop's system sent them. Reply as the customer to test features 2, 3 and 4.

import { ArrowUp, ChevronLeft, Info, MessageCircle, Search, Smartphone } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui";
import { api, REFRESH_EVENT } from "@/lib/api-client";
import { fmtDay, fmtTime } from "@/lib/time";
import type { Customer, Message } from "@/lib/types";

type Contact = Customer & { last_message_at: string | null; last_message: string | null };
type PhoneData = { shopName: string; now: string; contacts: Contact[]; thread: Message[] };

export function PhonePage() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>}>
      <PhoneSimulator />
    </Suspense>
  );
}

function PhoneSimulator() {
  const router = useRouter();
  const customerId = useSearchParams().get("customerId");
  const [data, setData] = useState<PhoneData | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    await api("/api/tick", "POST"); // send any reminders that are due
    setData(await api<PhoneData>(`/api/phone${customerId ? `?customerId=${customerId}` : ""}`));
  }, [customerId]);

  useEffect(() => {
    // Poll the server: load now, then every few seconds, and whenever the demo clock moves.
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 3000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  if (!data) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;

  const active = data.contacts.find((c) => c.id === customerId) ?? null;
  const q = query.trim().toLowerCase();
  const contacts = data.contacts.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone ?? "").includes(q) || c.code.toLowerCase().includes(q));

  return (
    <div className="px-6 py-6 lg:px-8">
      <header>
        <p className="text-sm text-muted">Demo tool</p>
        <h1 className="font-display text-4xl leading-tight">Customer phones</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          See exactly what each customer receives, and reply as them. In a real deployment these messages go to their
          actual phone by SMS or Messenger.
        </p>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[320px_1fr]">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="border-b border-line p-3">
            <label className="flex items-center gap-2 rounded-lg bg-stone-100 px-3 py-2 text-sm">
              <Search className="size-4 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers" className="w-full bg-transparent outline-none placeholder:text-stone-400" />
            </label>
          </div>
          <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">
            {contacts.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => router.replace(`/phone?customerId=${c.id}`)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${c.id === customerId ? "bg-brand-soft/60" : "hover:bg-stone-50"}`}
                >
                  <Avatar name={c.name} size="sm" tone={c.id === customerId ? "brand" : "neutral"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{c.name}</span>
                      <span className="tabular shrink-0 text-[11px] text-muted">{c.last_message_at ? fmtTime(c.last_message_at) : ""}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-muted">
                      {c.channel === "sms" ? <Smartphone className="size-3" /> : <MessageCircle className="size-3" />}
                      {c.channel === "sms" ? "SMS" : "Messenger"} · {c.code}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{c.last_message ?? "No messages yet"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col items-center">
          {active ? (
            <Phone key={active.id} contact={active} shopName={data.shopName} now={data.now} thread={data.thread} onSent={load} />
          ) : (
            <div className="grid h-[720px] w-[360px] place-items-center rounded-[3rem] border border-dashed border-stone-300 p-10 text-center text-sm text-muted">
              Pick a customer on the left to open their phone.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Phone({
  contact,
  shopName,
  now,
  thread,
  onSent,
}: {
  contact: Contact;
  shopName: string;
  now: string;
  thread: Message[];
  onSent: () => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const messenger = contact.channel === "messenger";

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [thread.length]);

  async function send(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    setDraft("");
    try {
      await api("/api/phone/reply", "POST", { customerId: contact.id, body: text });
      await onSent();
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="relative h-[720px] w-[360px] rounded-[3.2rem] bg-[#1b1c1f] p-[11px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-black/40">
        <div className="relative flex h-full flex-col overflow-hidden rounded-[2.6rem] bg-white">
          {/* Status bar */}
          <div className="relative flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold">
            <span className="tabular">{fmtTime(now).replace(/\s?[AP]M/i, "")}</span>
            <span className="absolute left-1/2 top-2.5 h-[26px] w-[96px] -translate-x-1/2 rounded-full bg-black" />
            <span className="flex items-center gap-1.5">
              <Signal />
              <span className="text-[11px]">{messenger ? "5G" : "LTE"}</span>
              <Battery />
            </span>
          </div>

          {/* App header */}
          {messenger ? (
            <div className="flex shrink-0 items-center gap-2.5 border-b border-stone-100 px-3 pb-2.5 pt-1">
              <ChevronLeft className="size-6 text-[#0a7cff]" />
              <span className="relative">
                <span className="grid size-9 place-items-center rounded-full bg-ink font-display text-base text-white">{shopName[0]}</span>
                <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-green-500" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold leading-tight">{shopName}</p>
                <p className="text-[11px] text-stone-500">Typically replies instantly</p>
              </div>
              <Info className="size-5 text-[#0a7cff]" />
            </div>
          ) : (
            <div className="flex shrink-0 flex-col items-center border-b border-stone-200 bg-stone-50/80 pb-2 pt-1">
              <div className="flex w-full items-center px-3">
                <ChevronLeft className="size-6 text-[#0a7cff]" />
              </div>
              <span className="-mt-5 grid size-11 place-items-center rounded-full bg-gradient-to-b from-stone-400 to-stone-500 text-sm font-semibold text-white">
                {shopName
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <p className="mt-1 text-[11px] font-medium">{shopName}</p>
            </div>
          )}

          {/* Conversation */}
          <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
            {thread.length === 0 && <p className="pt-24 text-center text-xs text-stone-400">No messages yet</p>}
            {thread.map((m, i) => {
              // Show a day label whenever the day changes, like a real messaging app.
              const day = fmtDay(m.created_at);
              const showDay = i === 0 || fmtDay(thread[i - 1].created_at) !== day;
              const mine = m.direction === "in"; // the customer's own reply
              const nextSame = thread[i + 1]?.direction === m.direction;
              return (
                <div key={m.id}>
                  {showDay && (
                    <p className="tabular py-2 text-center text-[11px] text-stone-400">
                      {day} {fmtTime(m.created_at)}
                    </p>
                  )}
                  <div className={`flex items-end gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
                    {messenger && !mine && (
                      <span className={`grid size-6 shrink-0 place-items-center rounded-full bg-ink font-display text-[11px] text-white ${nextSame ? "invisible" : ""}`}>{shopName[0]}</span>
                    )}
                    <p
                      className={`max-w-[75%] whitespace-pre-wrap px-3.5 py-2 text-[14px] leading-snug ${
                        mine
                          ? messenger
                            ? "rounded-[18px] bg-[#0a7cff] text-white"
                            : "rounded-[18px] bg-[#34c759] text-white"
                          : messenger
                            ? "rounded-[18px] bg-[#f0f0f0] text-black"
                            : "rounded-[18px] bg-[#e9e9eb] text-black"
                      } ${mine && !nextSame ? "rounded-br-[6px]" : ""} ${!mine && !nextSame ? "rounded-bl-[6px]" : ""}`}
                      title={`${fmtDay(m.created_at)}, ${fmtTime(m.created_at)}`}
                    >
                      {m.body}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottom} />
          </div>

          {/* Quick replies and composer */}
          <div className="shrink-0 border-t border-stone-100 px-3 pb-6 pt-2">
            <div className="mb-2 flex gap-1.5">
              {["YES", "NO", "Oo po", "Hindi na po"].map((quick) => (
                <button
                  key={quick}
                  disabled={sending}
                  onClick={() => send(quick)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-40 ${messenger ? "border-[#0a7cff]/30 text-[#0a7cff]" : "border-stone-300 text-stone-700"}`}
                >
                  {quick}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="flex items-center gap-2 rounded-full border border-stone-300 py-1 pl-4 pr-1"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={messenger ? "Aa" : "Text Message"}
                className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-stone-400"
              />
              <button
                aria-label="Send"
                disabled={sending || !draft.trim()}
                className={`grid size-7 place-items-center rounded-full text-white disabled:opacity-30 ${messenger ? "bg-[#0a7cff]" : "bg-[#34c759]"}`}
              >
                <ArrowUp className="size-4" />
              </button>
            </form>
          </div>
          <span className="absolute bottom-2 left-1/2 h-1 w-32 -translate-x-1/2 rounded-full bg-black/80" />
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted">
        {contact.name}&apos;s phone · {contact.phone} · {messenger ? "Messenger" : "SMS"}
      </p>
    </>
  );
}

function Signal() {
  return (
    <svg viewBox="0 0 18 12" className="h-3 w-[18px]" fill="currentColor" aria-hidden>
      <rect x="0" y="8" width="3" height="4" rx="1" />
      <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
      <rect x="10" y="3" width="3" height="9" rx="1" />
      <rect x="15" y="0" width="3" height="12" rx="1" />
    </svg>
  );
}

function Battery() {
  return (
    <svg viewBox="0 0 27 13" className="h-3 w-[26px]" aria-hidden>
      <rect x="0.5" y="0.5" width="22" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4" />
      <rect x="2" y="2" width="16" height="9" rx="2" fill="currentColor" />
      <rect x="24" y="4" width="2" height="5" rx="1" fill="currentColor" opacity="0.4" />
    </svg>
  );
}
