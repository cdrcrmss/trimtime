"use client";

// The staff side of the app: requires sign-in, and shows the sidebar on every screen.

import { Sidebar } from "@/components/sidebar";
import { StaffProvider } from "@/components/staff-context";

export function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <StaffProvider>
      <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
        <Sidebar />
        <div className="min-w-0">{children}</div>
      </div>
    </StaffProvider>
  );
}
