/** Posts and forgets: it outlives the page, and never throws or waits. */
export function sendAndForget(path: string, body: Record<string, unknown>) {
  try {
    void fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    /* Nothing on screen depends on it. */
  }
}
