// Small building blocks shared by every screen, so the look stays consistent.

import type { AppointmentStatus } from "@/lib/types";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={`grid size-7 place-items-center rounded-md ${light ? "bg-white text-brand" : "bg-brand text-white"}`}
      >
        {/* Two blades of a pair of scissors, drawn as a simple mark. */}
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      </span>
      <span className={`font-display text-xl leading-none ${light ? "text-white" : "text-ink"}`}>TrimTime</span>
    </span>
  );
}

export function Avatar({ name, size = "md", tone = "neutral" }: { name: string; size?: "sm" | "md" | "lg"; tone?: "neutral" | "brand" }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const sizes = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" };
  const tones = { neutral: "bg-stone-200 text-stone-700", brand: "bg-brand-soft text-brand" };
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-semibold ${sizes[size]} ${tones[tone]}`}>
      {initials}
    </span>
  );
}

export const STATUS: Record<AppointmentStatus, { label: string; dot: string; badge: string; block: string }> = {
  booked: {
    label: "Awaiting reply",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    block: "border-l-amber-500 bg-amber-50/70",
  },
  confirmed: {
    label: "Confirmed",
    dot: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    block: "border-l-emerald-600 bg-emerald-50/70",
  },
  completed: {
    label: "Completed",
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700 ring-slate-200",
    block: "border-l-slate-400 bg-slate-50",
  },
  no_show: {
    label: "No-show",
    dot: "bg-red-600",
    badge: "bg-red-50 text-red-800 ring-red-200",
    block: "border-l-red-600 bg-red-50/70",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-stone-300",
    badge: "bg-stone-100 text-stone-500 ring-stone-200",
    block: "border-l-stone-300 bg-stone-50 opacity-60",
  },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${s.badge}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function WaitlistBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-brass-soft px-2 py-0.5 text-[11px] font-medium text-brass ring-1 ring-inset ring-brass/30">
      Filled from waitlist
    </span>
  );
}

export const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;

// ---------- Form and layout pieces used across the staff screens ----------

export const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none transition placeholder:text-stone-400 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-stone-50";

export const buttonClass = {
  primary: "inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover disabled:opacity-50",
  secondary: "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium transition hover:border-stone-300 disabled:opacity-50",
  ghost: "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-stone-100 hover:text-ink disabled:opacity-50",
  danger: "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50",
};

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-sm text-muted">{eyebrow}</p>}
        <h1 className="font-display text-4xl leading-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, actions, children, className = "" }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-line bg-surface ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="inline-flex items-center gap-2.5 text-sm">
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-brand" : "bg-stone-300"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/30 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-surface shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-2xl">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md px-2 py-1 text-muted hover:bg-stone-100">
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string }) {
  if (!message) return null;
  return <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-xl">{message}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>;
}

export const SOURCE_LABEL = { online: "Online", waitlist: "Waitlist", walk_in: "Walk-in", phone: "Phone-in" } as const;
export const LANGUAGE_LABEL = { en: "English", tl: "Tagalog", ilo: "Ilocano" } as const;
