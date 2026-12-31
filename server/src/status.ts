/** Delivery progress order. A later status never gets overwritten by an earlier one (events can arrive out of order). */
const RANK: Record<string, number> = { queued: 0, sending: 1, accepted: 2, sent: 3, delivered: 4, read: 5 };
const KNOWN = new Set(["sent", "delivered", "read", "failed"]);

export function isKnownStatus(s: unknown): s is "sent" | "delivered" | "read" | "failed" {
  return typeof s === "string" && KNOWN.has(s);
}

/** Current statuses that the incoming webhook status is allowed to overwrite. Empty = ignore. */
export function overwritable(incoming: string): string[] {
  if (incoming === "failed") return ["sending", "accepted", "sent"]; // never turn delivered/read into failed
  const r = RANK[incoming];
  if (r === undefined) return [];
  return Object.keys(RANK).filter(k => RANK[k] < r);
}

/** Pull a readable error out of a Meta status payload. */
export function statusError(status: any): { code: string | null; message: string | null } {
  const e = Array.isArray(status?.errors) ? status.errors[0] : null;
  if (!e) return { code: null, message: null };
  const message = [e.title, e.message, e.error_data?.details].filter(Boolean).join(" · ").slice(0, 500) || null;
  return { code: e.code != null ? String(e.code) : null, message };
}
