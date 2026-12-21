// The customer's "manage my booking" link. The token in the address is read inside
// Suspense so the page shell can still be prerendered.
import { Suspense } from "react";
import { ManageScreen } from "./screen";

export default function Page({ params }: PageProps<"/a/[token]">) {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>}>
      <ManageScreen params={params} />
    </Suspense>
  );
}
