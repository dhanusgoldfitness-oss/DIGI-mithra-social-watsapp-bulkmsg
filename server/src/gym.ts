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
