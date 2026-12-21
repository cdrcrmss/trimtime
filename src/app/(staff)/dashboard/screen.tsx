"use client";

// The schedule: a day view (one column per barber) and a week view (one column per day),
// appointment details and actions, walk-in / phone-in booking, the waitlist and key numbers.

import { ChevronLeft, ChevronRight, MessageSquareText, Plus, Repeat2, TrendingDown, Users, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NewBookingModal } from "@/components/new-booking";
import { useStaff } from "@/components/staff-context";
import { Avatar, buttonClass, peso, SOURCE_LABEL, STATUS, StatusBadge, Toast, WaitlistBadge } from "@/components/ui";
import { api, REFRESH_EVENT, refreshAll } from "@/lib/api-client";
import type { ScheduleData } from "@/lib/dashboard";
import { addDays, fmtDay, fmtTime, fromManila, HOUR, MINUTE } from "@/lib/time";
import type { AppointmentStatus } from "@/lib/types";

type Entry = ScheduleData["schedule"][number];
type View = "day" | "week";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const manilaHour = (iso: string) => new Date(new Date(iso).getTime() + 8 * HOUR).getUTCHours();
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 || h === 24 ? "AM" : "PM"}`;

/** The hours the calendar should show: from the earliest shift start to the latest shift end. */
function hourRange(data: ScheduleData): [number, number] {
  const shifts = data.shifts.flatMap((d) => d.barbers).filter((b) => b.start && b.end);
  if (shifts.length === 0) return [10, 19];
  const open = Math.floor(Math.min(...shifts.map((s) => toMinutes(s.start!))) / 60);
  const close = Math.ceil(Math.max(...shifts.map((s) => toMinutes(s.end!))) / 60);
  return [open, close];
}

export function SchedulePage() {
  const { branchId, user } = useStaff();
  const [date, setDate] = useState<string | null>(null);
  const [view, setView] = useState<View>("day");
  const [data, setData] = useState<ScheduleData | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    await api("/api/tick", "POST"); // send any reminders that are due
    const q = new URLSearchParams({ view, branchId, ...(date ? { date } : {}) });
    const d = await api<ScheduleData>(`/api/staff/schedule?${q}`);
    setData(d);
    // After closing time, the owner is planning tomorrow, so open on that day.
    if (!date) setDate(manilaHour(d.now) >= 19 ? addDays(d.today, 1) : d.today);
  }, [date, view, branchId]);

  useEffect(() => {
    // Poll the server: load now, then every few seconds, and whenever the demo clock moves.
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 5000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  async function act(id: string, body: object, message: (offersSent: number) => string) {
    try {
      const { offersSent } = await api<{ offersSent: number }>(`/api/appointments/${id}`, "PATCH", body);
      setToast(message(offersSent));
      refreshAll();
    } catch (err) {
      setToast((err as Error).message);
    }
  }

  if (!data || !date) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;

  const { stats } = data;
  const visible = data.schedule.filter((a) => a.status !== "cancelled");
  const awaiting = visible.filter((a) => a.status === "booked" && new Date(a.starts_at) > new Date(data.now)).length;
  const selected = data.schedule.find((a) => a.id === selectedId) ?? null;
  const step = view === "week" ? 7 : 1;
  // Render from the data we have (it may still be the previous view for a moment after switching).
  const isWeek = data.dates.length > 1;
  const title =
    isWeek
      ? `${fmtDay(fromManila(data.dates[0], "12:00"))} – ${fmtDay(fromManila(data.dates[6], "12:00"))}`
      : date === data.today
        ? "Today"
        : date === addDays(data.today, 1)
          ? "Tomorrow"
          : fmtDay(fromManila(date, "12:00"));

  return (
    <div className="px-6 py-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Schedule · {data.branch?.name} branch</p>
          <h1 className="font-display text-4xl leading-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted">
            {visible.length} appointments
            {awaiting > 0 && (
              <>
                {" · "}
                <span className="font-medium text-amber-700">{awaiting} awaiting reply</span>
              </>
            )}
            {!isWeek && ` · ${fmtDay(fromManila(date, "12:00"))}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-line bg-surface p-1 text-sm">
            {(["day", "week"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`rounded-md px-3 py-1.5 font-medium capitalize ${view === v ? "bg-stone-100" : "text-muted hover:text-ink"}`}>
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
            <IconButton label="Previous" onClick={() => setDate(addDays(date, -step))}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <button onClick={() => setDate(data.today)} className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-stone-100">
              Today
            </button>
            <IconButton label="Next" onClick={() => setDate(addDays(date, step))}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
          <button onClick={() => setCreating(true)} className={buttonClass.primary}>
            <Plus className="size-4" /> Walk-in / phone booking
          </button>
        </div>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={TrendingDown} label="No-show rate · 30 days" value={pct(stats.noShowRate)} note={`${stats.noShows} no-shows · ${peso(stats.lostPesos)} lost`} />
        <Kpi icon={MessageSquareText} label="Confirmed after reminder" value={pct(stats.confirmRate)} note={`${stats.remindersSent} reminders sent in 30 days`} />
        <Kpi icon={Repeat2} label="Recovered by waitlist" value={peso(stats.pesosRecovered)} note={`${stats.slotsRecovered} slot${stats.slotsRecovered === 1 ? "" : "s"} refilled`} brass />
        <Kpi icon={Users} label="On the waitlist" value={String(stats.waiting)} note="from today onward" />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
        {!isWeek ? (
          <DayView data={data} entries={visible} selectedId={selectedId} onSelect={setSelectedId} />
        ) : (
          <WeekView
            data={data}
            entries={visible}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onOpenDay={(d) => {
              setDate(d);
              setView("day");
            }}
          />
        )}

        <aside className="space-y-4">
          {selected ? (
            <Details
              entry={selected}
              barber={data.barbers.find((b) => b.id === selected.barber_id)?.name ?? ""}
              onClose={() => setSelectedId(null)}
              onStatus={(status) =>
                act(selected.id, { status }, (offers) => {
                  if (status !== "cancelled") return status === "completed" ? "Marked as completed." : status === "no_show" ? "Marked as a no-show." : "Marked as confirmed.";
                  setSelectedId(null);
                  return offers ? `Slot freed. Offered to ${offers} ${offers === 1 ? "person" : "people"} on the waitlist.` : "Appointment cancelled. No one on the waitlist for this slot.";
                })
              }
              onDepositPaid={() => act(selected.id, { deposit: "paid" }, () => "Deposit marked as paid. The customer got a confirmation.")}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">Select an appointment to see details and actions.</p>
          )}

          <Panel title={isWeek ? "Waitlist this week" : "Waitlist"} count={data.waitlist.filter((w) => w.status === "waiting").length}>
            {data.waitlist.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted">No one is waiting.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.waitlist.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Avatar name={w.customer.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{w.customer.name}</p>
                      <p className="truncate text-xs text-muted">
                        {isWeek && `${fmtDay(fromManila(w.date, "12:00"))} · `}
                        {w.service.name} · {w.barber ?? "any barber"}
                      </p>
                    </div>
                    <span className={`text-[11px] ${w.status === "filled" ? "font-medium text-brass" : "text-muted"}`}>{w.status === "filled" ? "Got a slot" : "Waiting"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Recent messages">
            <ul className="divide-y divide-line">
              {data.recentMessages.slice(0, 5).map((m) => (
                <li key={m.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium">
                      {m.direction === "out" ? "To " : "From "}
                      {m.customer?.name}
                    </span>
                    <span className="tabular text-muted">{fmtTime(m.created_at)}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{m.body}</p>
                </li>
              ))}
            </ul>
            <Link href="/messages" className="block border-t border-line px-4 py-2.5 text-xs font-medium text-brand hover:underline">
              See all messages
            </Link>
          </Panel>
        </aside>
      </div>

      {creating && (
        <NewBookingModal
          branchId={branchId}
          defaultDate={view === "day" ? date : data.today}
          isOwner={user.role === "owner"}
          onClose={() => setCreating(false)}
          onSaved={(message) => {
            setCreating(false);
            setToast(message);
            refreshAll();
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

// ---------- Day view: one column per barber ----------

const DAY_HOUR_PX = 72;

function DayView({ data, entries, selectedId, onSelect }: { data: ScheduleData; entries: Entry[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const date = data.dates[0];
  const [open, close] = hourRange(data);
  const origin = fromManila(date, `${String(open).padStart(2, "0")}:00`).getTime();
  const hours = Array.from({ length: close - open + 1 }, (_, i) => open + i);
  const height = (close - open) * DAY_HOUR_PX;
  const y = (ms: number) => ((ms - origin) / MINUTE / 60) * DAY_HOUR_PX;
  const nowY = y(new Date(data.now).getTime());
  const cols = `56px repeat(${data.barbers.length}, minmax(130px, 1fr))`;

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid border-b border-line" style={{ gridTemplateColumns: cols }}>
        <div />
        {data.barbers.map((b) => {
          const shift = data.shifts[0].barbers.find((s) => s.barber_id === b.id);
          return (
            <div key={b.id} className="flex items-center gap-2.5 border-l border-line px-3 py-3">
              <Avatar name={b.name} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{b.name}</p>
                <p className="truncate text-[11px] text-muted">
                  {shift?.off ? shift.off : `${fmtTime(fromManila(date, shift!.start!))} – ${fmtTime(fromManila(date, shift!.end!))}`}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative grid" style={{ gridTemplateColumns: cols, height }}>
        <div className="relative">
          {hours.map((h, i) => (
            <span
              key={h}
              className={`tabular absolute right-2 text-[11px] text-muted ${i === 0 ? "translate-y-1" : i === hours.length - 1 ? "-translate-y-full" : "-translate-y-1/2"}`}
              style={{ top: i * DAY_HOUR_PX }}
            >
              {hourLabel(h)}
            </span>
          ))}
        </div>
        {data.barbers.map((b) => {
          const shift = data.shifts[0].barbers.find((s) => s.barber_id === b.id)!;
          const shiftTop = shift.start ? y(fromManila(date, shift.start).getTime()) : 0;
          const shiftBottom = shift.end ? y(fromManila(date, shift.end).getTime()) : height;
          return (
            <div key={b.id} className="relative border-l border-line">
              {hours.slice(1, -1).map((_, i) => (
                <div key={i} className="absolute inset-x-0 border-t border-line/70" style={{ top: (i + 1) * DAY_HOUR_PX }} />
              ))}
              {/* Grey out the hours this barber isn't working */}
              {shift.off ? (
                <div className="absolute inset-0 grid place-items-center bg-stripes text-xs font-medium text-muted">{shift.off}</div>
              ) : (
                <>
                  <div className="absolute inset-x-0 top-0 bg-stone-100/70" style={{ height: shiftTop }} />
                  <div className="absolute inset-x-0 bottom-0 bg-stone-100/70" style={{ top: shiftBottom }} />
                </>
              )}
              {entries
                .filter((a) => a.barber_id === b.id)
                .map((a) => (
                  <Block key={a.id} entry={a} top={y(new Date(a.starts_at).getTime())} height={(a.service.duration_min / 60) * DAY_HOUR_PX} selected={selectedId === a.id} onSelect={onSelect} />
                ))}
            </div>
          );
        })}
        {date === data.today && nowY >= 0 && nowY <= height && (
          <div className="pointer-events-none absolute left-14 right-0 z-10 flex items-center" style={{ top: nowY }}>
            <span className="-ml-1 size-2 rounded-full bg-red-500" />
            <span className="h-px flex-1 bg-red-500" />
          </div>
        )}
      </div>
      <Legend />
    </section>
  );
}

// ---------- Week view: one column per day, a narrow lane per barber ----------

const WEEK_HOUR_PX = 44;

function WeekView({
  data,
  entries,
  selectedId,
  onSelect,
  onOpenDay,
}: {
  data: ScheduleData;
  entries: Entry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpenDay: (date: string) => void;
}) {
  const [open, close] = hourRange(data);
  const hours = Array.from({ length: close - open + 1 }, (_, i) => open + i);
  const height = (close - open) * WEEK_HOUR_PX;
  const lanes = data.barbers.length;

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid border-b border-line" style={{ gridTemplateColumns: "48px repeat(7, minmax(84px, 1fr))" }}>
        <div />
        {data.dates.map((d) => {
          const count = entries.filter((a) => a.starts_at && fmtDay(a.starts_at) === fmtDay(fromManila(d, "12:00"))).length;
          const closed = data.shifts.find((s) => s.date === d)!.barbers.every((b) => b.off);
          return (
            <button key={d} onClick={() => onOpenDay(d)} className={`border-l border-line px-2 py-2.5 text-left hover:bg-stone-50 ${d === data.today ? "bg-brand-soft/50" : ""}`}>
              <p className="text-[11px] uppercase tracking-wide text-muted">{fromManila(d, "12:00").toLocaleDateString("en-PH", { weekday: "short", timeZone: "Asia/Manila" })}</p>
              <p className="tabular text-lg font-semibold leading-tight">{fromManila(d, "12:00").toLocaleDateString("en-PH", { day: "numeric", timeZone: "Asia/Manila" })}</p>
              <p className="text-[11px] text-muted">{closed ? "Closed" : `${count} booked`}</p>
            </button>
          );
        })}
      </div>
      <div className="relative grid" style={{ gridTemplateColumns: "48px repeat(7, minmax(84px, 1fr))", height }}>
        <div className="relative">
          {hours.map((h, i) => (
            <span
              key={h}
              className={`tabular absolute right-1.5 text-[10px] text-muted ${i === 0 ? "translate-y-1" : i === hours.length - 1 ? "-translate-y-full" : "-translate-y-1/2"}`}
              style={{ top: i * WEEK_HOUR_PX }}
            >
              {hourLabel(h)}
            </span>
          ))}
        </div>
        {data.dates.map((d) => {
          const origin = fromManila(d, `${String(open).padStart(2, "0")}:00`).getTime();
          const shift = data.shifts.find((s) => s.date === d)!;
          const allOff = shift.barbers.every((b) => b.off);
          return (
            <div key={d} className="relative border-l border-line">
              {hours.slice(1, -1).map((_, i) => (
                <div key={i} className="absolute inset-x-0 border-t border-line/70" style={{ top: (i + 1) * WEEK_HOUR_PX }} />
              ))}
              {allOff && <div className="absolute inset-0 grid place-items-center bg-stripes px-1 text-center text-[11px] font-medium text-muted">{shift.barbers[0]?.off}</div>}
              {entries
                .filter((a) => fmtDay(a.starts_at) === fmtDay(fromManila(d, "12:00")))
                .map((a) => {
                  const lane = Math.max(0, data.barbers.findIndex((b) => b.id === a.barber_id));
                  const top = ((new Date(a.starts_at).getTime() - origin) / MINUTE / 60) * WEEK_HOUR_PX;
                  return (
                    <button
                      key={a.id}
                      onClick={() => onSelect(a.id)}
                      title={`${fmtTime(a.starts_at)} ${a.customer.name} · ${a.service.name}`}
                      className={`absolute rounded-[3px] border-l-2 ${STATUS[a.status].block} ${selectedId === a.id ? "ring-2 ring-brand" : ""} ${a.source === "waitlist" ? "outline outline-1 outline-brass/60" : ""}`}
                      style={{
                        top: top + 1,
                        height: Math.max(6, (a.service.duration_min / 60) * WEEK_HOUR_PX - 2),
                        left: `calc(${(lane / lanes) * 100}% + 2px)`,
                        width: `calc(${100 / lanes}% - 4px)`,
                      }}
                    />
                  );
                })}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[11px] text-muted">
        <span>Lanes, left to right: {data.barbers.map((b) => b.name).join(", ")}. Click a day to open it.</span>
      </div>
    </section>
  );
}

function Block({ entry: a, top, height, selected, onSelect }: { entry: Entry; top: number; height: number; selected: boolean; onSelect: (id: string) => void }) {
  const short = a.service.duration_min <= 30;
  return (
    <button
      onClick={() => onSelect(a.id)}
      className={`absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] px-2 text-left transition hover:shadow-md ${STATUS[a.status].block} ${selected ? "ring-2 ring-brand" : ""} ${
        a.source === "waitlist" ? "outline outline-1 outline-brass/50" : ""
      }`}
      style={{ top: top + 1, height: height - 2 }}
    >
      <div className={`flex ${short ? "items-center gap-1.5 py-1" : "flex-col py-1.5"} min-w-0 text-xs`}>
        <span className="tabular shrink-0 text-[11px] text-muted">{fmtTime(a.starts_at)}</span>
        <span className="truncate font-medium">{a.customer.name}</span>
        {!short && (
          <span className="truncate text-[11px] text-muted">
            {a.service.name}
            {a.source !== "online" && ` · ${SOURCE_LABEL[a.source]}`}
          </span>
        )}
      </div>
      {a.deposit_status === "pending" && <Wallet className="absolute right-1.5 top-1.5 size-3 text-amber-700" />}
    </button>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[11px] text-muted">
      {(["booked", "confirmed", "completed", "no_show"] as const).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span className={`size-2 rounded-full ${STATUS[s].dot}`} /> {STATUS[s].label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-brass" /> Filled from waitlist
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Wallet className="size-3 text-amber-700" /> Deposit not paid
      </span>
    </div>
  );
}

// ---------- Side panel ----------

function Details({
  entry,
  barber,
  onClose,
  onStatus,
  onDepositPaid,
}: {
  entry: Entry;
  barber: string;
  onClose: () => void;
  onStatus: (status: AppointmentStatus) => void;
  onDepositPaid: () => void;
}) {
  const live = entry.status === "booked" || entry.status === "confirmed";
  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <div className="flex items-center gap-3">
          <Avatar name={entry.customer.name} tone="brand" />
          <div>
            <p className="font-medium">{entry.customer.name}</p>
            <p className="tabular text-xs text-muted">
              {entry.customer.code} · {entry.customer.phone ?? "no mobile number"}
            </p>
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted hover:bg-stone-100">
          <X className="size-4" />
        </button>
      </div>
      <div className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={entry.status} />
          {entry.source === "waitlist" && <WaitlistBadge />}
          {entry.deposit_status === "pending" && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">₱{entry.deposit_amount} deposit unpaid</span>
          )}
          {entry.deposit_status === "paid" && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">₱{entry.deposit_amount} deposit paid</span>
          )}
        </div>
        <dl className="space-y-2">
          <Item label="Service" value={`${entry.service.name} · ${peso(entry.service.price)}`} />
          <Item label="When" value={`${fmtDay(entry.starts_at)}, ${fmtTime(entry.starts_at)} to ${fmtTime(entry.ends_at)}`} />
          <Item label="Barber" value={barber} />
          <Item label="Booked by" value={SOURCE_LABEL[entry.source]} />
          <Item label="Reminders by" value={entry.customer.channel === "sms" ? "SMS" : "Messenger"} />
          <Item label="First reminder" value={entry.reminder_first_at ? `Sent ${fmtTime(entry.reminder_first_at)}` : "Not sent"} />
          <Item label="Second reminder" value={entry.reminder_second_at ? `Sent ${fmtTime(entry.reminder_second_at)}` : "Not sent"} />
        </dl>
        {entry.customer.notes && <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-muted">Note: {entry.customer.notes}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href={`/phone?customerId=${entry.customer_id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <MessageSquareText className="size-4" /> Conversation
          </Link>
          <Link href={`/customers?id=${entry.customer_id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <Users className="size-4" /> Customer profile
          </Link>
        </div>
      </div>
      {live && (
        <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
          {entry.deposit_status === "pending" && (
            <button onClick={onDepositPaid} className={`${buttonClass.secondary} col-span-2`}>
              <Wallet className="size-4" /> Mark deposit as paid
            </button>
          )}
          {entry.status === "booked" && entry.deposit_status !== "pending" && (
            <button onClick={() => onStatus("confirmed")} className={`${buttonClass.secondary} col-span-2`}>
              Mark as confirmed
            </button>
          )}
          <button onClick={() => onStatus("completed")} className={buttonClass.primary}>
            Completed
          </button>
          <button onClick={() => onStatus("no_show")} className={buttonClass.secondary}>
            No-show
          </button>
          <button onClick={() => onStatus("cancelled")} className={`${buttonClass.danger} col-span-2`}>
            Cancel and offer to waitlist
          </button>
        </div>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, note, brass }: { icon: typeof Users; label: string; value: string; note: string; brass?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${brass ? "border-brass/30 bg-brass-soft" : "border-line bg-surface"}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">{label}</p>
        <Icon className={`size-4 ${brass ? "text-brass" : "text-stone-400"}`} />
      </div>
      <p className="tabular mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{note}</p>
    </div>
  );
}

function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {count !== undefined && <span className="tabular rounded-full bg-stone-100 px-2 py-0.5 text-xs text-muted">{count}</span>}
      </div>
      {children}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} onClick={onClick} className="rounded-md p-1.5 text-muted hover:bg-stone-100 hover:text-ink">
      {children}
    </button>
  );
}

