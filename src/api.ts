import { createClient } from "@supabase/supabase-js";

export const DEMO = import.meta.env.VITE_DEMO === "true";
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8080";
export const supabase = DEMO ? null : createClient(import.meta.env.VITE_SUPABASE_URL ?? "", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");

export type Contact = { id: string; display_name: string; phone_e164: string; language: "en" | "kn"; whatsapp_opt_in: boolean; consent_source: string | null; consent_at: string | null; opted_out_at: string | null };
export type Recipient = { id: string; status: string };
export type Campaign = { id: string; name: string; template_name: string; template_language_code: string | null; language: string; category: string; status: string; recipient_count: number; scheduled_at: string | null; created_at: string; gfk_campaign_recipients: Recipient[] };
export type TemplateInfo = { name: string; language: string; category: "MARKETING" | "UTILITY" | "AUTHENTICATION"; body: string; body_params: number; header_format: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT"; header_params: number; footer: string | null; buttons: string[]; unsupported: string | null };
export type ParamSpec = { source: "contact_name"; fallback?: string } | { source: "static"; value: string };
export type NewCampaign = { name: string; template_name: string; template_language_code: string; language: "en" | "kn"; category: "MARKETING" | "UTILITY"; template_params: ParamSpec[]; media_url?: string; media_type?: string; scheduled_at?: string };
export type ImportResult = { rows: number; inserted: number; duplicates: number; invalid: number; no_consent: number; invalid_rows: { row: number; reason: string }[]; no_consent_rows: { row: number; reason: string }[] };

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
  { id: "c1", display_name: "Ravi Kumar", phone_e164: "919000000001", language: "en", whatsapp_opt_in: true, consent_source: "Gym admission form", consent_at: "2026-12-01T10:00:00Z", opted_out_at: null },
  { id: "c2", display_name: "ಅನಿತಾ ಗೌಡ", phone_e164: "919000000002", language: "kn", whatsapp_opt_in: true, consent_source: "WhatsApp enquiry consent", consent_at: "2026-12-02T10:00:00Z", opted_out_at: null },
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

export const api = {
  templates: () => (DEMO ? Promise.resolve(demoTemplates) : call<TemplateInfo[]>("/api/templates")),
  me: () => (DEMO ? Promise.resolve({ owner_id: "demo", role: "owner" }) : call<{ owner_id: string }>("/api/me")),
  contacts: (page = 0, limit = 100) => (DEMO ? Promise.resolve({ data: demoContacts, total: demoContacts.length, page, limit }) : call<{ data: Contact[]; total: number; page: number; limit: number }>(`/api/contacts?page=${page}&limit=${limit}`)),
  importContacts: (file: File) => {
    if (DEMO) return Promise.resolve<ImportResult>({ rows: 5, inserted: 2, duplicates: 1, invalid: 1, no_consent: 1, invalid_rows: [{ row: 5, reason: "Invalid fields: phone" }], no_consent_rows: [{ row: 4, reason: "No verified WhatsApp opt-in" }] });
    const fd = new FormData(); fd.append("file", file);
    return call<ImportResult>("/api/contacts/import", { method: "POST", body: fd });
  },
  addContact: (c: { name: string; phone: string; language: "en" | "kn"; consent_source: string }) => (DEMO ? Promise.resolve({ ...demoContacts[0], id: "n" + Date.now(), display_name: c.name, phone_e164: c.phone.replace(/\D/g, ""), language: c.language, consent_source: c.consent_source } as Contact) : call<Contact>("/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...c, opt_in: true }) })),
  deleteContacts: (ids: string[]) => (DEMO ? Promise.resolve({ deleted: ids.length }) : call<{ deleted: number }>("/api/contacts/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) })),
  campaigns: () => (DEMO ? Promise.resolve(demoCampaigns) : call<Campaign[]>("/api/campaigns")),
  createCampaign: (c: NewCampaign) => (DEMO ? Promise.resolve({ id: "new" }) : call<{ id: string }>("/api/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) })),
  prepare: (id: string, contact_ids: string[]) => (DEMO ? Promise.resolve({ eligible_recipients: contact_ids.length, status: "queued" }) : call<{ eligible_recipients: number; status: string }>(`/api/campaigns/${id}/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact_ids }) })),
  pause: (id: string) => (DEMO ? Promise.resolve({}) : call(`/api/campaigns/${id}/pause`, { method: "POST" })),
  resume: (id: string) => (DEMO ? Promise.resolve({}) : call(`/api/campaigns/${id}/resume`, { method: "POST" })),
};
