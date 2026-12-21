// Server wrapper: staff screens check sign-in in the browser first, so they are
// not expected to render instantly on navigation (tells Next.js not to validate that).
import { MessagesPage } from "./screen";

export const instant = false;

export default function Page() {
  return <MessagesPage />;
}
