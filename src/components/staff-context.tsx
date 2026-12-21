"use client";

// Who is signed in and which branch they are looking at, shared by every staff screen.
// If nobody is signed in, the visitor is sent to the sign-in page.

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import type { Branch, Role } from "@/lib/types";

type StaffUser = { id: string; name: string; email: string; role: Role; branch_id: string | null };
type StaffState = {
  user: StaffUser;
  shopName: string;
  branches: Branch[];
  branchId: string;
  setBranchId: (id: string) => void;
};

const StaffContext = createContext<StaffState | null>(null);

export function useStaff(): StaffState {
  const value = useContext(StaffContext);
  if (!value) throw new Error("useStaff must be used inside the staff layout");
  return value;
}

export function StaffProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<Omit<StaffState, "setBranchId"> | null>(null);

  useEffect(() => {
    api<{ user: StaffUser; branches: Branch[]; shopName: string }>("/api/auth/me")
      .then(({ user, branches, shopName }) => {
        const saved = localStorage.getItem("tt_branch");
        const branchId = user.role === "staff" && user.branch_id ? user.branch_id : branches.find((b) => b.id === saved)?.id ?? branches[0]?.id ?? "";
        setState({ user, branches, shopName, branchId });
      })
      .catch(() => router.replace(`/login?next=${encodeURIComponent(path)}`));
    // Only on first load; switching pages keeps the same session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!state) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>;

  const setBranchId = (id: string) => {
    localStorage.setItem("tt_branch", id);
    setState({ ...state, branchId: id });
  };
  return <StaffContext.Provider value={{ ...state, setBranchId }}>{children}</StaffContext.Provider>;
}
