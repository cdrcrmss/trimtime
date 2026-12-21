"use client";

// Owner settings, one tab per area.

import { useEffect, useState } from "react";
import { BarbersSection, ServicesSection, ShopSection, TimeOffSection } from "@/components/settings/catalog";
import { BackupSection, BillingSection, DepositsSection, MessagesSection, TeamSection } from "@/components/settings/operations";
import { useStaff } from "@/components/staff-context";
import { PageHeader, Toast } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { Config } from "@/lib/config";

const TABS = [
  ["shop", "Shop & branches"],
  ["services", "Services"],
  ["barbers", "Barbers & hours"],
  ["timeoff", "Days off"],
  ["messages", "Messages & reminders"],
  ["deposits", "Deposits & loyalty"],
  ["team", "Team"],
  ["billing", "Billing"],
  ["backup", "Backup & privacy"],
] as const;
type Tab = (typeof TABS)[number][0];

export function SettingsPage() {
  const { user } = useStaff();
  const [tab, setTab] = useState<Tab>("shop");
  const [config, setConfig] = useState<Config | null>(null);
  const [today, setToday] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    api<{ config: Config }>("/api/settings").then((r) => setConfig(r.config));
    api<{ today: string }>("/api/catalog").then((r) => setToday(r.today));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function save(patch: Partial<Config>) {
    try {
      const r = await api<{ config: Config }>("/api/settings", "PUT", patch);
      setConfig(r.config);
      setToast("Settings saved.");
    } catch (err) {
      setToast((err as Error).message);
    }
  }

  if (user.role !== "owner") return <p className="p-8 text-sm text-muted">Only the owner can open settings.</p>;
  if (!config || !today) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      <PageHeader eyebrow="Settings" title="Shop settings" />
      <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
        <nav className="flex flex-wrap gap-1 lg:flex-col">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-2 text-left text-sm ${tab === id ? "bg-surface font-medium shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === "shop" && <ShopSection config={config} onSave={save} notify={setToast} />}
          {tab === "services" && <ServicesSection notify={setToast} />}
          {tab === "barbers" && <BarbersSection notify={setToast} />}
          {tab === "timeoff" && <TimeOffSection today={today} notify={setToast} />}
          {tab === "messages" && <MessagesSection config={config} onSave={save} />}
          {tab === "deposits" && <DepositsSection config={config} onSave={save} />}
          {tab === "team" && <TeamSection notify={setToast} selfId={user.id} />}
          {tab === "billing" && <BillingSection onSave={save} notify={setToast} />}
          {tab === "backup" && <BackupSection notify={setToast} />}
        </div>
      </div>
      <Toast message={toast} />
    </div>
  );
}
