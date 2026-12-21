"use client";

// Staff navigation, branch switcher, the signed-in user, and the demo clock.
// The demo clock is only for the pitch: it moves "now" forward so reminders
// can be shown without waiting a day.

import {
  BarChart3,
  CalendarDays,
  ExternalLink,
  FastForward,
  ListOrdered,
  LogOut,
  RotateCcw,
  Send,
  Settings,
  Smartphone,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStaff } from "@/components/staff-context";
import { Logo } from "@/components/ui";
import { api, REFRESH_EVENT, refreshAll } from "@/lib/api-client";
import { fmtDay, fmtTime } from "@/lib/time";

const NAV = [
  { href: "/dashboard", label: "Schedule", icon: CalendarDays },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/waitlist", label: "Waitlist", icon: ListOrdered },
  { href: "/messages", label: "Messages", icon: Send },
  { href: "/phone", label: "Customer phones", icon: Smartphone },
  { href: "/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, ownerOnly: true },
];

export function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const { user, shopName, branches, branchId, setBranchId } = useStaff();
  const [now, setNow] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => api<{ now: string }>("/api/demo").then((r) => setNow(r.now)).catch(() => {});
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 15000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, []);

  async function run(body: object, label: string) {
    setBusy(true);
    try {
      const r = await api<{ sentFirst?: number; sentSecond?: number }>("/api/demo", "POST", body);
      const sent = (r.sentFirst ?? 0) + (r.sentSecond ?? 0);
      setNote(r.sentFirst === undefined ? label : `${label} ${sent} reminder${sent === 1 ? "" : "s"} sent.`);
      refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await api("/api/auth/logout", "POST");
    router.replace("/login");
  }

  return (
    <aside className="flex flex-col border-b border-line bg-surface lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
      <div className="px-5 py-5">
        <Link href="/">
          <Logo />
        </Link>
      </div>

      <div className="mx-3 rounded-xl border border-line px-3 py-2.5">
        <div className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-ink font-display text-lg text-white">{shopName[0]}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{shopName}</p>
            {branches.length > 1 && user.role === "owner" ? (
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  refreshAll();
                }}
                aria-label="Branch"
                className="-ml-1 w-full cursor-pointer rounded bg-transparent text-xs text-muted outline-none hover:text-ink"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} branch
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-muted">{branches.find((b) => b.id === branchId)?.name} branch</p>
            )}
          </div>
        </div>
      </div>

      <nav className="mt-4 flex flex-wrap gap-1 px-3 lg:flex-col lg:flex-nowrap">
        {NAV.filter((n) => !n.ownerOnly || user.role === "owner").map(({ href, label, icon: Icon }) => {
          const active = path === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active ? "bg-brand-soft font-medium text-brand" : "text-muted hover:bg-stone-100 hover:text-ink"
              }`}
            >
              <Icon className="size-4" /> {label}
            </Link>
          );
        })}
        <Link href="/book" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-stone-100 hover:text-ink">
          <ExternalLink className="size-4" /> Booking page
        </Link>
      </nav>

      <div className="mt-auto space-y-3 p-3">
        <div className="rounded-xl border border-dashed border-stone-300 bg-canvas p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Demo clock</p>
            <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">PITCH ONLY</span>
          </div>
          <p className="tabular mt-2 text-sm font-medium">{now ? `${fmtDay(now)}, ${fmtTime(now)}` : "…"}</p>
          <div className="mt-2.5 grid grid-cols-3 gap-1">
            {(
              [
                [30, "+30m"],
                [120, "+2h"],
                [1440, "+1d"],
              ] as const
            ).map(([minutes, label]) => (
              <button
                key={label}
                disabled={busy}
                onClick={() => run({ action: "advance", minutes }, `Moved ${label}.`)}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-line bg-surface py-1.5 text-xs font-medium hover:border-stone-300 disabled:opacity-50"
              >
                <FastForward className="size-3" /> {label}
              </button>
            ))}
          </div>
          <button
            disabled={busy}
            onClick={() => confirm("Reset all demo data and the clock? Any changes you made will be lost.") && run({ action: "reset" }, "Demo data reset.")}
            className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs text-muted hover:text-red-700 disabled:opacity-50"
          >
            <RotateCcw className="size-3" /> Reset demo data
          </button>
          {note && <p className="mt-1 text-[11px] leading-snug text-muted">{note}</p>}
        </div>

        <div className="flex items-center gap-3 px-2">
          <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
            {user.name[0]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="text-xs capitalize text-muted">{user.role}</p>
          </div>
          <button onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 text-muted hover:bg-stone-100 hover:text-ink">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
