export type RecipientRow = { campaign_id: string; status: string; provider_message_id: string | null; error_code: string | null; error_message: string | null; created_at: string };
export type CampaignRow = { id: string; name: string; template_name: string; created_at: string };
export type Funnel = { recipients: number; sent: number; delivered: number; read: number; failed: number; suppressed: number };

const SENT = new Set(["accepted", "sent", "delivered", "read"]);
const DELIVERED = new Set(["delivered", "read"]);
const isDry = (r: RecipientRow) => (r.provider_message_id ?? "").startsWith("dry-run-");

export function funnelOf(rows: RecipientRow[]): Funnel {
  const f: Funnel = { recipients: rows.length, sent: 0, delivered: 0, read: 0, failed: 0, suppressed: 0 };
  for (const r of rows) {
    if (SENT.has(r.status)) f.sent++;
    if (DELIVERED.has(r.status)) f.delivered++;
    if (r.status === "read") f.read++;
    if (r.status === "failed") f.failed++;
    if (r.status === "suppressed") f.suppressed++;
  }
  return f;
}

/** Campaigns that never went to WhatsApp (every message is a dry run, or nothing was sent) are left out, so test runs do not inflate the numbers. */
export function summarize(rows: RecipientRow[], campaigns: CampaignRow[]) {
  const byCampaign = new Map<string, RecipientRow[]>();
  rows.forEach(r => byCampaign.set(r.campaign_id, [...(byCampaign.get(r.campaign_id) ?? []), r]));
  const live = new Set<string>(); let hidden = 0;
  for (const [id, rs] of byCampaign) { if (rs.some(r => r.provider_message_id && !isDry(r))) live.add(id); else hidden++; }
  const real = rows.filter(r => live.has(r.campaign_id));
  const names = new Map(campaigns.map(c => [c.id, c]));

  const daily = new Map<string, number>();
  real.filter(r => SENT.has(r.status)).forEach(r => { const d = r.created_at.slice(0, 10); daily.set(d, (daily.get(d) ?? 0) + 1); });

  const fails = new Map<string, number>();
  real.filter(r => r.status === "failed").forEach(r => { const k = `${r.error_code ? r.error_code + ": " : ""}${r.error_message ?? "No reason recorded"}`; fails.set(k, (fails.get(k) ?? 0) + 1); });

  return {
    totals: funnelOf(real),
    daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, sent]) => ({ date, sent })),
    campaigns: [...live].map(id => ({ id, name: names.get(id)?.name ?? "Deleted campaign", template_name: names.get(id)?.template_name ?? "", created_at: names.get(id)?.created_at ?? "", ...funnelOf(real.filter(r => r.campaign_id === id)) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    failures: [...fails.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([reason, count]) => ({ reason, count })),
    hidden_test_campaigns: hidden,
  };
}
