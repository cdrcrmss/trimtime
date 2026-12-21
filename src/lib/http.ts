// Turns errors into clear JSON responses for the browser.

import { connection } from "next/server";
import { AuthError } from "./auth";
import { InputError } from "./schedule";
import { resetDemoData } from "./seed";
import { all, SlotTakenError } from "./store";

export async function respond(work: () => Promise<unknown>): Promise<Response> {
  // Tells Next.js to run this on every request instead of prerendering it at build time,
  // because the data changes constantly. It must stay outside the try block.
  await connection();
  try {
    const result = await work();
    return result instanceof Response ? result : Response.json(result);
  } catch (err) {
    if (err instanceof AuthError) return Response.json({ error: err.message }, { status: err.status });
    if (err instanceof InputError) return Response.json({ error: err.message }, { status: 400 });
    if (err instanceof SlotTakenError) return Response.json({ error: err.message }, { status: 409 });
    console.error(err);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

/** Loads the sample data the first time the app runs on an empty database. */
export async function ensureSeeded(): Promise<void> {
  if ((await all("branches")).length === 0) await resetDemoData();
}
