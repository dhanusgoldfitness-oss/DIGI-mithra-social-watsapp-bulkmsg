import { createClient } from "@supabase/supabase-js";

export const DEMO = import.meta.env.VITE_DEMO === "true";
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8080";
export const supabase = DEMO ? null : createClient(import.meta.env.VITE_SUPABASE_URL ?? "", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");

export type Contact = { id: string; display_name: string; phone_e164: string; language: "en" | "kn"; whatsapp_opt_in: boolean; consent_source: string | null; consent_at: string | null; opted_out_at: string | null; gym_member_id?: string | null; plan_name?: string | null; plan_amount?: number | null; paid_amount?: number | null; pending_amount?: number | null; purchase_date?: string | null; membership_expires_on?: string | null; birth_date?: string | null };
export type ContactEdit = { id: string; display_name?: string; language?: "en" | "kn"; gym_member_id?: string | null; plan_name?: string | null; plan_amount?: number | null; paid_amount?: number | null; pending_amount?: number | null; purchase_date?: string | null; birth_date?: string | null; membership_expires_on?: string | null; opt_out?: true };
export type Recipient = { id: string; status: string };
export type Campaign = { id: string; name: string; template_name: string; template_language_code: string | null; language: string; category: string; status: string; recipient_count: number; scheduled_at: string | null; created_at: string; gfk_campaign_recipients: Recipient[] };
export type TemplateInfo = { name: string; language: string; category: "MARKETING" | "UTILITY" | "AUTHENTICATION"; body: string; body_params: number; header_format: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT"; header_params: number; footer: string | null; buttons: string[]; unsupported: string | null };
export type Delivery = { id: string; status: string; provider_message_id: string | null; error_code: string | null; error_message: string | null; updated_at: string; campaign_id: string; gfk_contacts: { display_name: string; phone_e164: string } | null; gfk_campaigns: { name: string } | null };
export type Inbound = { id: string; from_phone: string; profile_name: string; msg_type: string; body: string; is_opt_out: boolean; reviewed: boolean; received_at: string; gfk_contacts: { display_name: string } | null };
export type ActivityEvent = { id: string; at: string; kind: string; title: string; detail: string };
export type MediaItem = { url: string; type: string; uses: number; last_used: string; campaigns: string[] };
export type Label = { id: string; name: string; kind: "group" | "tag"; count: number };
export type Funnel = { recipients: number; sent: number; delivered: number; read: number; failed: number; suppressed: number };
export type Analytics = { days: number; totals: Funnel; daily: { date: string; sent: number }[]; campaigns: (Funnel & { id: string; name: string; template_name: string; created_at: string })[]; failures: { reason: string; count: number }[]; hidden_test_campaigns: number; optouts: number; replies: number };
export type DateContact = { id: string; display_name: string; phone_e164: string; language: "en" | "kn"; whatsapp_opt_in: boolean; opted_out_at: string | null; birth_date: string | null; membership_expires_on: string | null };
export type Rule = { id: string; name: string; kind: "birthday" | "renewal"; template_name: string; template_language_code: string; language: "en" | "kn"; audience?: "language" | "all"; template_params: ParamSpec[]; days_before: number; sender_phone_number_id?: string | null; enabled: boolean; last_run_at: string | null; last_result: string | null };
export type NewRule = Pick<Rule, "name" | "kind" | "template_name" | "template_language_code" | "language" | "audience" | "template_params" | "days_before"> & { sender_phone_number_id?: string };
export type Suppressed = { id: string; phone_e164: string; reason: string; created_at: string };
export type SystemStatus = { checked_at: string; dry_run: boolean; graph_version: string; sender_phone_number_id: string | null; config: { access_token: boolean; app_secret: boolean; verify_token: boolean; business_account_id: boolean };
  database: { ok: boolean; ms?: number; error?: string }; redis: { ok: boolean; ms?: number; error?: string }; queue: { ok: boolean; counts?: Record<string, number>; error?: string }; worker: { ok: boolean | null; count?: number }; last_webhook: { event_type: string; received_at: string } | null };
export type ParamSpec = { source: "contact_name"; fallback?: string } | { source: "static"; value: string };
export type Senders = { default_id: string | null; data: { id: string; display: string; name: string | null; quality: string | null; verified: boolean; daily_limit?: number | null }[] };
export type WaNumber = { id: string; display: string; name: string | null; quality: string | null; verified: boolean; status: string | null; name_status: string | null; limit: string | null };
export type NewCampaign = { name: string; template_name: string; template_language_code: string; language: "en" | "kn"; category: "MARKETING" | "UTILITY"; template_params: ParamSpec[]; sender_phone_number_id?: string; media_url?: string; media_type?: string; scheduled_at?: string };
export type ImportResult = { rows: number; inserted: number; duplicates: number; details_updated?: number; details_errors?: number; invalid: number; no_consent: number; invalid_rows: { row: number; reason: string }[]; no_consent_rows: { row: number; reason: string }[] };

async function token(): Promise<string> {
  const { data } = await supabase!.auth.getSession();
  if (!data.session) throw new Error("Please sign in again");
  return data.session.access_token;
}
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { authorization: `Bearer ${await token()}`, ...(init.headers as Record<string, string> | undefined) };
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
  return body as T;
}

// ---- demo fixtures ----
const demoContacts: Contact[] = [
  { id: "c1", display_name: "Ravi Kumar", phone_e164: "919000000001", language: "en", whatsapp_opt_in: true, consent_source: "Gym admission form", consent_at: "2026-12-01T10:00:00Z", opted_out_at: null, gym_member_id: "790", plan_name: "3 months", plan_amount: 4500, paid_amount: 4500, pending_amount: 0, purchase_date: "2026-11-27", membership_expires_on: "2027-02-27" },
  { id: "c2", display_name: "ಅನಿತಾ ಗೌಡ", phone_e164: "919000000002", language: "kn", whatsapp_opt_in: true, consent_source: "WhatsApp enquiry consent", consent_at: "2026-12-02T10:00:00Z", opted_out_at: null, gym_member_id: "754", plan_name: "Silver PT 3 months", plan_amount: 11999, paid_amount: 10000, pending_amount: 1999, purchase_date: "2026-10-09", membership_expires_on: "2027-01-09" },
  { id: "c3", display_name: "Suresh B", phone_e164: "919000000003", language: "en", whatsapp_opt_in: false, consent_source: "Replied STOP", consent_at: "2026-11-02T10:00:00Z", opted_out_at: "2026-12-20T09:00:00Z" },
  { id: "c4", display_name: "Meena R", phone_e164: "919000000004", language: "en", whatsapp_opt_in: true, consent_source: "Gym admission form", consent_at: "2026-12-05T10:00:00Z", opted_out_at: null },
];
const mk = (n: number, s: string) => Array.from({ length: n }, (_, i) => ({ id: s + i, status: s }));
const demoCampaigns: Campaign[] = [
  { id: "k1", name: "New Year membership offer", template_name: "new_year_offer", template_language_code: "en", language: "en", category: "MARKETING", status: "completed", recipient_count: 1240, scheduled_at: null, created_at: "2026-12-30T09:00:00Z", gfk_campaign_recipients: [...mk(520, "read"), ...mk(664, "delivered"), ...mk(19, "sent"), ...mk(37, "failed")] },
  { id: "k2", name: "Renewal reminder", template_name: "gfk_expiry_3d", template_language_code: "en_US", language: "en", category: "UTILITY", status: "processing", recipient_count: 86, scheduled_at: null, created_at: "2026-12-31T08:00:00Z", gfk_campaign_recipients: [...mk(40, "accepted"), ...mk(46, "queued")] },
  { id: "k3", name: "Republic Day offer", template_name: "republic_day", template_language_code: "kn", language: "kn", category: "MARKETING", status: "draft", recipient_count: 0, scheduled_at: null, created_at: "2026-12-31T10:00:00Z", gfk_campaign_recipients: [] },
];

const demoTemplates: TemplateInfo[] = [
  { name: "hello_world", language: "en_US", category: "UTILITY", body: "Welcome and congratulations!! This message demonstrates your ability to send a WhatsApp message notification.", body_params: 0, header_format: "TEXT", header_params: 0, footer: "WhatsApp Business Platform sample message", buttons: [], unsupported: null },
  { name: "gfk_expiry_3d", language: "en_US", category: "UTILITY", body: "Hi {{1}}, your Gold Fitness membership expires in 3 days. Renew at the front desk.", body_params: 1, header_format: "NONE", header_params: 0, footer: null, buttons: [], unsupported: null },
  { name: "dgf_birthday", language: "en_US", category: "MARKETING", body: "Happy birthday {{1}}! Enjoy a free session on us this week.", body_params: 1, header_format: "IMAGE", header_params: 0, footer: null, buttons: ["Stop promotions"], unsupported: null },
];

const demoInbound: Inbound[] = [
  { id: "i1", from_phone: "919000000001", profile_name: "Ravi", msg_type: "text", body: "What are the new year membership offers?", is_opt_out: false, reviewed: false, received_at: "2026-12-31T09:12:00Z", gfk_contacts: { display_name: "Ravi Kumar" } },
  { id: "i2", from_phone: "919000000003", profile_name: "Anita", msg_type: "text", body: "STOP", is_opt_out: true, reviewed: false, received_at: "2026-12-30T17:40:00Z", gfk_contacts: { display_name: "Anita S" } },
  { id: "i3", from_phone: "919000000002", profile_name: "Manju", msg_type: "image", body: "payment receipt", is_opt_out: false, reviewed: true, received_at: "2026-12-29T11:05:00Z", gfk_contacts: { display_name: "Manjunath" } },
];
const demoLabels: Label[] = [{ id: "g1", name: "Morning batch", kind: "group", count: 2 }, { id: "g2", name: "Ladies batch", kind: "group", count: 1 }, { id: "t1", name: "Active member", kind: "tag", count: 3 }, { id: "t2", name: "Renewal due", kind: "tag", count: 1 }];
const demoAnalytics = (days: number): Analytics => ({ days, hidden_test_campaigns: 2, optouts: 3, replies: 41,
  totals: { recipients: 1290, sent: 1243, delivered: 1184, read: 520, failed: 37, suppressed: 10 },
  daily: Array.from({ length: Math.min(days, 14) }, (_, i) => ({ date: new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10), sent: [0, 0, 120, 0, 0, 340, 0, 0, 0, 90, 0, 480, 0, 213][i] })).filter(d => d.sent),
  campaigns: [{ id: "c1", name: "New Year offer 2027", template_name: "gfk_new_year_offer", created_at: "2026-12-31T10:00:00Z", recipients: 640, sent: 620, delivered: 600, read: 310, failed: 12, suppressed: 8 }, { id: "c2", name: "December renewals", template_name: "renewal_reminder", created_at: "2026-12-10T10:00:00Z", recipients: 650, sent: 623, delivered: 584, read: 210, failed: 25, suppressed: 2 }],
  failures: [{ reason: "131026: Message undeliverable", count: 30 }, { reason: "131049: Not delivered to maintain healthy ecosystem engagement", count: 7 }] });
const demoDates: DateContact[] = demoContacts.map((c, i) => ({ id: c.id, display_name: c.display_name, phone_e164: c.phone_e164, language: c.language, whatsapp_opt_in: c.whatsapp_opt_in, opted_out_at: c.opted_out_at, birth_date: i === 0 ? new Date().toISOString().slice(0, 10).replace(/^\d{4}/, "1990") : i === 1 ? "1988-01-09" : null, membership_expires_on: i === 0 ? new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10) : i === 2 ? "2026-12-20" : null }));
const demoRules: Rule[] = [{ id: "r1", name: "Birthday greeting (English)", kind: "birthday", template_name: "birthday_wish", template_language_code: "en", language: "en", template_params: [{ source: "contact_name" }], days_before: 0, enabled: false, last_run_at: null, last_result: null }];
const demoDeliveries: Delivery[] = [
  { id: "d1", status: "read", provider_message_id: "wamid.HBgM…A1", error_code: null, error_message: null, updated_at: "2026-12-30T09:20:00Z", campaign_id: "k1", gfk_contacts: { display_name: "Ravi Kumar", phone_e164: "919000000001" }, gfk_campaigns: { name: "New Year membership offer" } },
  { id: "d2", status: "delivered", provider_message_id: "wamid.HBgM…B2", error_code: null, error_message: null, updated_at: "2026-12-30T09:18:00Z", campaign_id: "k1", gfk_contacts: { display_name: "Meena R", phone_e164: "919000000004" }, gfk_campaigns: { name: "New Year membership offer" } },
  { id: "d3", status: "failed", provider_message_id: "wamid.HBgM…C3", error_code: "131026", error_message: "Message undeliverable · Recipient not on WhatsApp", updated_at: "2026-12-30T09:17:00Z", campaign_id: "k1", gfk_contacts: { display_name: "Suresh B", phone_e164: "919000000003" }, gfk_campaigns: { name: "New Year membership offer" } },
  { id: "d4", status: "queued", provider_message_id: null, error_code: null, error_message: null, updated_at: "2026-12-31T08:00:00Z", campaign_id: "k2", gfk_contacts: { display_name: "ಅನಿತಾ ಗೌಡ", phone_e164: "919000000002" }, gfk_campaigns: { name: "Renewal reminder" } },
];

export const api = {
  senders: () => (DEMO ? Promise.resolve<Senders>({ default_id: "1", data: [{ id: "1", display: "+91 97400 18911", name: "Gold Fitness Kengeri", quality: "GREEN", verified: true }] }) : call<Senders>("/api/senders")),
  numbers: () => (DEMO ? Promise.resolve({ default_id: "1", data: [{ id: "1", display: "+91 97400 18911", name: "Gold Fitness Kengeri", quality: "GREEN", verified: true, status: "CONNECTED", name_status: "APPROVED", limit: "TIER_1K" }] as WaNumber[] }) : call<{ default_id: string | null; data: WaNumber[] }>("/api/numbers")),
  numberPost: <T,>(action: string, body: object) => (DEMO ? Promise.reject(new Error("Not available in the demo")) : call<T>(`/api/numbers/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })),
  templates: () => (DEMO ? Promise.resolve(demoTemplates) : call<TemplateInfo[]>("/api/templates")),
  me: () => (DEMO ? Promise.resolve({ owner_id: "demo", role: "owner" }) : call<{ owner_id: string }>("/api/me")),
  contacts: (page = 0, limit = 100, q = "", sort: "recent" | "gym" = "recent") => (DEMO ? Promise.resolve((() => { const t = q.trim().toLowerCase(); let d = t ? demoContacts.filter(c => (c.display_name + c.phone_e164 + (c.gym_member_id ?? "")).toLowerCase().includes(t)) : demoContacts; if (sort === "gym") d = [...d].sort((a, b) => (Number(a.gym_member_id) || 1e9) - (Number(b.gym_member_id) || 1e9)); return { data: d, total: d.length, page, limit }; })()) : call<{ data: Contact[]; total: number; page: number; limit: number }>(`/api/contacts?page=${page}&limit=${limit}${q.trim() ? "&q=" + encodeURIComponent(q.trim()) : ""}${sort === "gym" ? "&sort=gym" : ""}`)),
  importContacts: (file: File) => {
    if (DEMO) return Promise.resolve<ImportResult>({ rows: 5, inserted: 2, duplicates: 1, details_updated: 1, invalid: 1, no_consent: 1, invalid_rows: [{ row: 5, reason: "Invalid fields: phone" }], no_consent_rows: [{ row: 4, reason: "No verified WhatsApp opt-in" }] });
    const fd = new FormData(); fd.append("file", file);
    return call<ImportResult>("/api/contacts/import", { method: "POST", body: fd });
  },
  addContact: (c: { name: string; phone: string; language: "en" | "kn"; consent_source: string; gym_member_id?: string; plan_name?: string }) => (DEMO ? Promise.resolve({ ...demoContacts[0], id: "n" + Date.now(), display_name: c.name, phone_e164: c.phone.replace(/\D/g, ""), language: c.language, consent_source: c.consent_source } as Contact) : call<Contact>("/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...c, opt_in: true }) })),
  updateContact: (c: ContactEdit) => (DEMO ? Promise.resolve({ ...demoContacts[0], ...c } as Contact) : call<Contact>("/api/contacts/update", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) })),
  deleteContacts: (ids: string[]) => (DEMO ? Promise.resolve({ deleted: ids.length }) : call<{ deleted: number }>("/api/contacts/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) })),
  inbound: (filter = "", page = 0) => (DEMO ? Promise.resolve({ data: demoInbound.filter(m => !filter || (filter === "optout" ? m.is_opt_out : !m.reviewed)), total: demoInbound.length, unreviewed: demoInbound.filter(m => !m.reviewed).length, page, limit: 100 }) : call<{ data: Inbound[]; total: number; unreviewed: number; page: number; limit: number }>(`/api/inbound?page=${page}&limit=100${filter ? `&filter=${filter}` : ""}`)),
  reviewInbound: (ids: string[], reviewed = true) => (DEMO ? Promise.resolve({ updated: ids.length }) : call<{ updated: number }>("/api/inbound/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids, reviewed }) })),
  activity: () => (DEMO ? Promise.resolve({ data: [
    { id: "a1", at: "2026-12-31T14:50:00Z", kind: "campaign", title: "Campaign “New Year offer 2027” created", detail: "gfk_new_year_offer · 3 recipients · now completed" },
    { id: "a2", at: "2026-12-31T09:12:00Z", kind: "reply", title: "Reply from Ravi", detail: "What are the new year membership offers?" },
    { id: "a3", at: "2026-12-30T17:40:00Z", kind: "optout", title: "Opt-out request from +919000000003", detail: "STOP" },
    { id: "a4", at: "2026-12-30T10:00:00Z", kind: "contact", title: "Contact added: Ravi Kumar", detail: "Consent: walk-in form" },
  ] as ActivityEvent[] }) : call<{ data: ActivityEvent[] }>("/api/activity")),
  media: () => (DEMO ? Promise.resolve({ data: [{ url: "https://example.com/new-year.jpg", type: "image", uses: 2, last_used: "2026-12-31T10:00:00Z", campaigns: ["New Year offer 2027"] }] as MediaItem[] }) : call<{ data: MediaItem[] }>("/api/media")),
  labels: () => (DEMO ? Promise.resolve({ data: demoLabels }) : call<{ data: Label[] }>("/api/labels")),
  createLabel: (name: string, kind: "group" | "tag") => (DEMO ? Promise.resolve<Label>({ id: "l" + Date.now(), name, kind, count: 0 }) : call<Label>("/api/labels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, kind }) })),
  deleteLabel: (id: string) => (DEMO ? Promise.resolve({ deleted: true }) : call<{ deleted: boolean }>("/api/labels/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) })),
  labelMembers: (label_id: string, contact_ids: string[], action: "add" | "remove") => (DEMO ? Promise.resolve({ changed: contact_ids.length }) : call<{ changed: number }>("/api/labels/members", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ label_id, contact_ids, action }) })),
  segment: (o: { language?: "en" | "kn" | ""; labels?: string[]; all?: boolean } = {}) => (DEMO ? Promise.resolve({ data: demoContacts.filter(c => (!o.language || c.language === o.language) && (o.all || (c.whatsapp_opt_in && !c.opted_out_at))), total: 0 }) : call<{ data: Contact[]; total: number }>(`/api/segment?${new URLSearchParams({ ...(o.language ? { language: o.language } : {}), ...(o.labels?.length ? { labels: o.labels.join(",") } : {}), ...(o.all ? { all: "1" } : {}) })}`)),
  analytics: (days = 30) => (DEMO ? Promise.resolve(demoAnalytics(days)) : call<Analytics>(`/api/analytics?days=${days}`)),
  dates: () => (DEMO ? Promise.resolve({ data: demoDates, total: demoDates.length }) : call<{ data: DateContact[]; total: number }>("/api/dates")),
  saveDates: (id: string, patch: { birth_date?: string | null; membership_expires_on?: string | null }) => (DEMO ? Promise.resolve({ saved: true }) : call<{ saved: boolean }>("/api/contacts/dates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ...patch }) })),
  automation: () => (DEMO ? Promise.resolve({ engine_on: false, dry_run: true, data: demoRules }) : call<{ engine_on: boolean; dry_run: boolean; data: Rule[] }>("/api/automation")),
  createRule: (r: NewRule) => (DEMO ? Promise.resolve<Rule>({ ...r, id: "r" + Date.now(), enabled: false, last_run_at: null, last_result: null }) : call<Rule>("/api/automation", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r) })),
  toggleRule: (id: string, enabled: boolean) => (DEMO ? Promise.resolve({ enabled }) : call<{ enabled: boolean }>("/api/automation/toggle", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, enabled }) })),
  deleteRule: (id: string) => (DEMO ? Promise.resolve({ deleted: true }) : call<{ deleted: boolean }>("/api/automation/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) })),
  previewRule: (id: string) => (DEMO ? Promise.resolve({ would_send: 1, already_sent: 0, over_limit: false, sample: [{ display_name: "Ravi Kumar", phone_e164: "919000000001" }] }) : call<{ would_send: number; already_sent: number; over_limit: boolean; sample: { display_name: string; phone_e164: string }[] }>("/api/automation/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) })),
  deliveries: (campaignId = "", status = "", page = 0) => (DEMO ? Promise.resolve({ data: demoDeliveries.filter(d => (!status || d.status === status) && (!campaignId || d.campaign_id === campaignId)), total: demoDeliveries.length, page, limit: 100 }) : call<{ data: Delivery[]; total: number; page: number; limit: number }>(`/api/deliveries?page=${page}&limit=100${campaignId ? `&campaign_id=${campaignId}` : ""}${status ? `&status=${status}` : ""}`)),
  suppression: () => (DEMO ? Promise.resolve<Suppressed[]>([{ id: "s1", phone_e164: "919000000003", reason: "inbound_stop", created_at: "2026-12-20T09:00:00Z" }]) : call<Suppressed[]>("/api/suppression")),
  system: () => (DEMO ? Promise.resolve<SystemStatus>({ checked_at: new Date().toISOString(), dry_run: true, graph_version: "v23.0", sender_phone_number_id: "1293149400553401", config: { access_token: true, app_secret: true, verify_token: true, business_account_id: true }, database: { ok: true, ms: 41 }, redis: { ok: true, ms: 6 }, queue: { ok: true, counts: { waiting: 0, active: 0, delayed: 0, failed: 0, completed: 12 } }, worker: { ok: true, count: 1 }, last_webhook: { event_type: "delivered", received_at: new Date(Date.now() - 36e5).toISOString() } }) : call<SystemStatus>("/api/system")),
  campaigns: () => (DEMO ? Promise.resolve(demoCampaigns) : call<Campaign[]>("/api/campaigns")),
  createCampaign: (c: NewCampaign) => (DEMO ? Promise.resolve({ id: "new" }) : call<{ id: string }>("/api/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) })),
  prepare: (id: string, contact_ids: string[]) => (DEMO ? Promise.resolve({ eligible_recipients: contact_ids.length, status: "queued" }) : call<{ eligible_recipients: number; status: string }>(`/api/campaigns/${id}/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact_ids }) })),
  pause: (id: string) => (DEMO ? Promise.resolve({}) : call(`/api/campaigns/${id}/pause`, { method: "POST" })),
  resume: (id: string) => (DEMO ? Promise.resolve({}) : call(`/api/campaigns/${id}/resume`, { method: "POST" })),
};
