import { parseDate } from "./dates.js";

/** Gym member ID and package columns from an import row. Only non-empty values are returned, so files without them still import. */
export function gymFields(row: any): Record<string, unknown> {
 const txt=(v:unknown,max:number)=>{const t=String(v??"").replace(/\s+/g," ").trim();return t?t.slice(0,max):null;};
 const num=(v:unknown)=>{const t=String(v??"").replace(/[,₹\s]/g,"");if(t==="")return null;const n=Number(t);return Number.isFinite(n)&&n>=0&&n<1e9?n:null;};
 const o:Record<string,unknown>={};
 const id=txt(row.member_id??row.gym_id??row["Member Id"]??row["Gym ID"]??row["Member ID"],40);if(id)o.gym_member_id=id;
 const plan=txt(row.plan_name??row["Plan Name"],120);if(plan)o.plan_name=plan;
 const pa=num(row.plan_amount??row["Plan Amount"]);if(pa!==null)o.plan_amount=pa;
 const pd=num(row.paid_amount??row.paid??row.Paid);if(pd!==null)o.paid_amount=pd;
 const pe=num(row.pending_amount??row["Pending Amount"]);if(pe!==null)o.pending_amount=pe;
 const pu=parseDate(row.purchase_date??row["Purchase Date"]);if(pu)o.purchase_date=pu;
 return o;
}

/** Fields that describe the member (including their display name), never their consent. These are the only ones a re-import may write onto an existing contact. */
const DETAIL_KEYS = ["display_name", "gym_member_id", "plan_name", "plan_amount", "paid_amount", "pending_amount", "purchase_date", "birth_date", "membership_expires_on"] as const;

/**
 * For import rows whose phone was already in the list (not newly inserted), pick out only the detail fields.
 * Consent, opt-in and language are never included, so a re-import cannot change who may be messaged.
 */
export function existingContactUpdates(valid: Array<Record<string, any>>, insertedPhones: Set<string>): Array<{ phone: string; details: Record<string, unknown> }> {
  const out: Array<{ phone: string; details: Record<string, unknown> }> = [];
  for (const row of valid) {
    if (insertedPhones.has(row.phone_e164)) continue;
    const details: Record<string, unknown> = {};
    for (const k of DETAIL_KEYS) if (row[k] !== undefined && row[k] !== null && row[k] !== "") details[k] = row[k];
    if (Object.keys(details).length) out.push({ phone: row.phone_e164, details });
  }
  return out;
}

/** Orders contact ids by gym ID as a number (2 before 10), then by text; contacts without a gym ID go last. */
export function sortByGymId<T extends { id: string; gym_member_id: string | null }>(rows: T[]): T[] {
  const n = (v: string | null) => { const t = String(v ?? "").trim(); return /^\d+$/.test(t) ? Number(t) : null; };
  return [...rows].sort((a, b) => {
    const x = n(a.gym_member_id), y = n(b.gym_member_id);
    if (x !== null && y !== null) return x - y || a.id.localeCompare(b.id);
    if (x !== null) return -1;
    if (y !== null) return 1;
    const ea = !String(a.gym_member_id ?? "").trim(), eb = !String(b.gym_member_id ?? "").trim();
    if (ea !== eb) return ea ? 1 : -1;
    const t = String(a.gym_member_id ?? "").localeCompare(String(b.gym_member_id ?? ""));
    return t || a.id.localeCompare(b.id);
  });
}
