"use client";

// Small helpers shared by the settings sections.

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";

export type Notify = (message: string) => void;

/** Loads the rows of one admin table and offers add / save / delete that reload afterwards. */
export function useAdmin<T extends { id: string }>(table: string, notify: Notify) {
  const [rows, setRows] = useState<T[] | null>(null);
  const load = useCallback(async () => setRows((await api<{ rows: T[] }>(`/api/admin/${table}`)).rows), [table]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function run(work: () => Promise<unknown>, message: string) {
    try {
      await work();
      notify(message);
      await load();
      return true;
    } catch (err) {
      notify((err as Error).message);
      return false;
    }
  }
  return {
    rows,
    add: (body: object, message = "Added.") => run(() => api(`/api/admin/${table}`, "POST", body), message),
    save: (id: string, body: object, message = "Saved.") => run(() => api(`/api/admin/${table}/${id}`, "PATCH", body), message),
    remove: (id: string, message = "Deleted.") => run(() => api(`/api/admin/${table}/${id}`, "DELETE"), message),
  };
}

export function SectionIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <p className="mt-0.5 max-w-2xl text-sm text-muted">{children}</p>}
    </div>
  );
}
