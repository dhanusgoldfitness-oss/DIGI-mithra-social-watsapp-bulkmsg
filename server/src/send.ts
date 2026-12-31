export type SendResult =
  | { ok: true; messageId: string | null; attempts: number }
  | { ok: false; code: string; message: string; attempts: number; retryable: boolean };

/** Meta error codes that mean "slow down / try again", not "this message is bad". */
const RETRYABLE_CODES = new Set([4, 17, 32, 613, 130429, 131056, 80007, 131016]);

export function isRetryable(status: number, code?: number): boolean {
  if (status === 429 || status >= 500) return true;
  return code !== undefined && RETRYABLE_CODES.has(code);
}

export type Deps = {
  fetchFn: (url: string, init: any) => Promise<{ ok: boolean; status: number; headers: { get(n: string): string | null }; json(): Promise<any> }>;
  sleep: (ms: number) => Promise<void>;
};

export async function sendWithRetry(
  deps: Deps, url: string, init: any, opts: { maxAttempts?: number; baseDelayMs?: number } = {}
): Promise<SendResult> {
  const max = opts.maxAttempts ?? 4, base = opts.baseDelayMs ?? 1000;
  let last: SendResult = { ok: false, code: "UNKNOWN", message: "No attempt made", attempts: 0, retryable: false };
  for (let attempt = 1; attempt <= max; attempt++) {
    try {
      const res = await deps.fetchFn(url, init);
      const body: any = await res.json().catch(() => ({}));
      if (res.ok) return { ok: true, messageId: body?.messages?.[0]?.id ?? null, attempts: attempt };
      const code = body?.error?.code as number | undefined;
      const retryable = isRetryable(res.status, code);
      last = { ok: false, code: String(code ?? "META_" + res.status), message: body?.error?.message ?? "WhatsApp API error", attempts: attempt, retryable };
      if (!retryable) return last;
      const ra = Number(res.headers.get("retry-after"));
      if (attempt < max) await deps.sleep(ra > 0 ? Math.min(ra * 1000, 60000) : base * 4 ** (attempt - 1));
    } catch (e: any) {
      last = { ok: false, code: "NETWORK", message: e?.message ?? "Network error", attempts: attempt, retryable: true };
      if (attempt < max) await deps.sleep(base * 4 ** (attempt - 1));
    }
  }
  return last;
}

export type Counts = { queued: number; sending: number; accepted: number; failed: number; other: number };

/** Decide the campaign status once dispatch has finished. */
export function finalStatus(c: Counts): "completed" | "failed" | "processing" {
  if (c.queued > 0 || c.sending > 0) return "processing";
  const delivered = c.accepted + c.other; // accepted by Meta, or later sent/delivered/read via webhook
  return delivered === 0 && c.failed > 0 ? "failed" : "completed";
}
