"use client";

// Owner reports: no-show rate before vs after TrimTime, weekly trend, busiest days and
// hours, messages sent and their cost, money recovered, and Excel/CSV exports.

import { Download, Table2 } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { buttonClass, Card, PageHeader, peso, SOURCE_LABEL } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { ReportsData } from "@/lib/reports";
import { fmtDay, fromManila } from "@/lib/time";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const day = (d: string) => fmtDay(fromManila(d, "12:00"));
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`;

/** One floating tooltip shared by every chart on the page. */
type Tip = { x: number; y: number; title: string; lines: string[] } | null;

export function ReportsPage() {
  const [branchId, setBranchId] = useState("all");
  const [data, setData] = useState<ReportsData | null>(null);
  const [tip, setTip] = useState<Tip>(null);

  useEffect(() => {
    let cancelled = false;
    api<ReportsData>(`/api/reports?branchId=${branchId}`).then((d) => !cancelled && setData(d));
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  const show = (e: React.MouseEvent, title: string, lines: string[]) => setTip({ x: e.clientX, y: e.clientY, title, lines });
  const hide = () => setTip(null);

  if (!data) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;
  const { before, after } = data.beforeAfter;
  const drop = before.rate > 0 ? (before.rate - after.rate) / before.rate : 0;

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      <PageHeader
        eyebrow="Reports"
        title="How the shop is doing"
        description={`TrimTime went live on ${day(data.goLive)}. "Before" is the 30 days before that.`}
        actions={
          <>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm">
              <option value="all">All branches</option>
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {(["appointments", "customers", "messages"] as const).map((k) => (
              <a key={k} href={`/api/export/${k}`} className={buttonClass.secondary}>
                <Download className="size-4" /> {k[0].toUpperCase() + k.slice(1)} CSV
              </a>
            ))}
          </>
        }
      />

      {/* ---------- Before / after: the headline numbers ---------- */}
      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-xs text-muted">No-show rate before TrimTime</p>
          <p className="tabular mt-2 text-4xl font-semibold tracking-tight text-stone-500">{pct(before.rate)}</p>
          <p className="mt-1 text-xs text-muted">
            {before.noShows} of {before.finished} appointments · {peso(before.lostPesos)} lost · {day(before.from)} – {day(before.to)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-xs text-muted">No-show rate with TrimTime</p>
          <p className="tabular mt-2 text-4xl font-semibold tracking-tight text-brand">{pct(after.rate)}</p>
          <p className="mt-1 text-xs text-muted">
            {after.noShows} of {after.finished} appointments · {peso(after.lostPesos)} lost · since {day(after.from)}
          </p>
        </div>
        <div className="rounded-2xl border border-brass/30 bg-brass-soft p-5">
          <p className="text-xs text-muted">Change</p>
          <p className="tabular mt-2 text-4xl font-semibold tracking-tight">{drop > 0 ? `−${Math.round(drop * 100)}%` : drop < 0 ? `+${Math.round(-drop * 100)}%` : "0%"}</p>
          <p className="mt-1 text-xs text-muted">
            {drop > 0 ? "fewer no-shows" : "no improvement yet"} · {peso(data.money.recovered)} recovered by the waitlist
          </p>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <WeeklyTrend data={data} show={show} hide={hide} />
        <Busiest data={data} show={show} hide={hide} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Messages sent">
          <div className="grid grid-cols-2 gap-px bg-line">
            <Figure label="This month" value={String(data.messages.monthCount)} note={`₱${data.messages.monthCost.toFixed(2)} SMS cost`} />
            <Figure label="All time" value={String(data.messages.total)} note={`₱${data.messages.cost.toFixed(2)} · ${data.messages.segments} SMS parts`} />
            <Figure label="By channel" value={`${data.messages.sms} / ${data.messages.messenger}`} note="SMS / Messenger (Messenger is free)" />
            <Figure label="Failed" value={String(data.messages.failed)} note={data.messages.total ? `${pct(data.messages.failed / data.messages.total)} of messages` : "–"} />
          </div>
        </Card>
        <Card title="Messages by type">
          <HBars
            rows={data.messages.byKind.map((k) => ({ label: KIND[k.kind], value: k.count }))}
            unit="messages"
            show={show}
            hide={hide}
          />
        </Card>
        <Card title="Last 30 days">
          <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
            <Figure label="Revenue (completed)" value={peso(data.money.revenue30)} />
            <Figure label="Deposits kept" value={peso(data.money.depositsKept)} note="from no-shows" />
          </div>
          <p className="px-5 pt-4 text-xs font-medium text-muted">Where bookings came from</p>
          <HBars rows={data.money.sources.map((s) => ({ label: SOURCE_LABEL[s.source], value: s.count }))} unit="appointments" show={show} hide={hide} />
        </Card>
      </div>

      {tip && (
        <div className="pointer-events-none fixed z-50 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-xl" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <p className="font-medium">{tip.title}</p>
          {tip.lines.map((l) => (
            <p key={l} className="tabular text-white/75">
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

const KIND: Record<string, string> = {
  confirmation: "Confirmations",
  reminder: "Reminders",
  offer: "Waitlist offers",
  waitlist: "Waitlist notices",
  reply: "Auto-replies",
  deposit: "Deposit notices",
  change: "Changes",
};

type TipFns = { show: (e: React.MouseEvent, title: string, lines: string[]) => void; hide: () => void };

// ---------- Weekly no-show rate: one bar per week, grey before go-live, green after ----------

function WeeklyTrend({ data, show, hide }: { data: ReportsData } & TipFns) {
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(0.05, ...data.weeks.map((w) => w.rate));
  const top = Math.ceil(max * 20) / 20; // round the axis up to the next 5%
  const ticks = [0, top / 2, top];
  const H = 180;

  return (
    <Card
      title="No-show rate by week"
      actions={
        <button onClick={() => setAsTable(!asTable)} className={`${buttonClass.ghost} px-2 py-1 text-xs`}>
          <Table2 className="size-3.5" /> {asTable ? "Chart" : "Table"}
        </button>
      }
    >
      {asTable ? (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="px-5 py-2 font-medium">Week of</th>
              <th className="px-3 py-2 text-right font-medium">No-shows</th>
              <th className="px-3 py-2 text-right font-medium">Appointments</th>
              <th className="px-5 py-2 text-right font-medium">Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.weeks.map((w) => (
              <tr key={w.start}>
                <td className="px-5 py-2">{day(w.start)}</td>
                <td className="tabular px-3 py-2 text-right">{w.noShows}</td>
                <td className="tabular px-3 py-2 text-right">{w.finished}</td>
                <td className="tabular px-5 py-2 text-right">{pct(w.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="px-5 pb-4 pt-5">
          <div className="flex gap-3">
            {/* y axis */}
            <div className="relative w-9 shrink-0" style={{ height: H }}>
              {ticks.map((t) => (
                <span key={t} className="tabular absolute right-0 -translate-y-1/2 text-[11px] text-muted" style={{ top: H - (t / top) * H }}>
                  {Math.round(t * 100)}%
                </span>
              ))}
            </div>
            <div className="relative flex-1" style={{ height: H }}>
              {ticks.map((t) => (
                <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-stone-300" : "border-line"}`} style={{ top: H - (t / top) * H }} />
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {data.weeks.map((w) => (
                  <div
                    key={w.start}
                    className="group relative flex h-full flex-1 cursor-default items-end justify-center"
                    onMouseMove={(e) => show(e, `Week of ${day(w.start)}`, [`${pct(w.rate)} no-shows`, `${w.noShows} of ${w.finished} appointments`, w.afterGoLive ? "With TrimTime" : "Before TrimTime"])}
                    onMouseLeave={hide}
                  >
                    <div
                      className={`w-full max-w-7 rounded-t-[4px] transition group-hover:opacity-80 ${w.afterGoLive ? "bg-brand" : "bg-stone-300"}`}
                      style={{ height: Math.max(2, (w.rate / top) * H) }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="ml-12 mt-2 flex gap-[2px]">
            {data.weeks.map((w, i) => (
              <span key={w.start} className="tabular flex-1 text-center text-[10px] text-muted">
                {i % 2 === 0 ? fromManila(w.start, "12:00").toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" }) : ""}
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-stone-300" /> Before TrimTime
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-brand" /> With TrimTime
            </span>
          </div>
        </div>
      )}
    </Card>
  );
}

// ---------- Busiest days and hours: a heatmap, one green, darker = busier ----------

const HEAT = ["#f1f4f2", "#d3e2da", "#a8c7b6", "#79a58f", "#4c7f68", "#1f4d3f"];

function Busiest({ data, show, hide }: { data: ReportsData } & TipFns) {
  const { days, hours, grid, byDay, byHour, total } = data.busiest;
  const max = Math.max(1, ...grid.flat());
  const busiestDay = days[byDay.indexOf(Math.max(...byDay))];
  const busiestHour = hours[byHour.indexOf(Math.max(...byHour))];
  const shade = (n: number) => (n === 0 ? HEAT[0] : HEAT[Math.min(HEAT.length - 1, 1 + Math.floor((n / max) * (HEAT.length - 1.001)))]);

  return (
    <Card title="Busiest days and hours" actions={<span className="text-xs text-muted">last 60 days · {total} appointments</span>}>
      <div className="overflow-x-auto px-5 pb-4 pt-5">
        <div className="grid min-w-[440px] gap-[2px]" style={{ gridTemplateColumns: `40px repeat(${hours.length}, 1fr) 44px` }}>
          <span />
          {hours.map((h) => (
            <span key={h} className="tabular pb-1 text-center text-[10px] text-muted">
              {hourLabel(h)}
            </span>
          ))}
          <span className="pb-1 text-right text-[10px] text-muted">Total</span>
          {days.map((d, di) => (
            <Fragment key={d}>
              <span className="self-center text-xs text-muted">{d}</span>
              {hours.map((h, hi) => (
                <span
                  key={h}
                  className="h-7 rounded-[4px] ring-ink/40 hover:ring-2"
                  style={{ background: shade(grid[di][hi]) }}
                  onMouseMove={(e) => show(e, `${d}, ${hourLabel(h)}`, [`${grid[di][hi]} appointments`])}
                  onMouseLeave={hide}
                />
              ))}
              <span className="tabular self-center text-right text-xs">{byDay[di]}</span>
            </Fragment>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted">
          <span>
            Busiest: <span className="font-medium text-ink">{busiestDay}s</span> around <span className="font-medium text-ink">{hourLabel(busiestHour)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            Fewer
            {HEAT.map((c) => (
              <span key={c} className="size-3 rounded-[3px]" style={{ background: c }} />
            ))}
            More
          </span>
        </div>
      </div>
    </Card>
  );
}

// ---------- Simple horizontal bars ----------

function HBars({ rows, unit, show, hide }: { rows: { label: string; value: number }[]; unit: string } & TipFns) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <ul className="space-y-2.5 px-5 py-4">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[110px_1fr_44px] items-center gap-3 text-xs"
          onMouseMove={(e) => show(e, r.label, [`${r.value} ${unit}`, total ? `${pct(r.value / total)} of total` : ""].filter(Boolean))}
          onMouseLeave={hide}
        >
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-2.5 rounded-r-[4px] bg-brand" style={{ width: `${Math.max(r.value ? 2 : 0, (r.value / max) * 100)}%` }} />
          <span className="tabular text-right">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular mt-1 text-xl font-semibold">{value}</p>
      {note && <p className="mt-0.5 text-[11px] text-muted">{note}</p>}
    </div>
  );
}

