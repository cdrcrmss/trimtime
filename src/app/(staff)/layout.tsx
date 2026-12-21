// Staff screens check the sign-in in the browser first, so they are not meant to
// render instantly on navigation; this tells Next.js not to validate that.
import { StaffShell } from "@/components/staff-shell";

export const instant = false;

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
