/** Asks our own API. Every failure becomes an error with a message that the page can show. */
export async function load<T>(url: string, { body, method = body === undefined ? "GET" : "POST", signal }: { body?: unknown; method?: string; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(url, { method, signal, ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) })
    .catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}
