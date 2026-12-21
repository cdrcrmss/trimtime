// Used by the pages in the browser to call the API routes.

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

/** Pages listen for this to reload right away, e.g. after the demo clock moves. */
export const REFRESH_EVENT = "trimtime:refresh";

export function refreshAll() {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}
