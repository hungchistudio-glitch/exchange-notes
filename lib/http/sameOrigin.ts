/**
 * Whether a request came from this site's own pages.
 *
 * For the two routes anyone may post to without signing in (/api/counts and
 * /api/crashes). It keeps other sites' pages out, not a determined person
 * with curl; what they could do there is bounded in the database.
 */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";

  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

/** A small JSON body, or null when it is too long or is not JSON. */
export async function readSmallJson(request: Request, maxLength: number): Promise<Record<string, unknown> | null> {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > maxLength) return null;
    const text = await request.text();
    if (text.length > maxLength) return null;
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
