import type { ReactNode } from "react";
import { Check, CheckCheck, Clock, X, Pause, CircleDashed } from "lucide-react";

const MAP: Record<string, [string, string, ReactNode]> = {
  draft: ["warn", "Draft", <CircleDashed size={14} />], ready: ["info", "Ready", <Clock size={14} />], scheduled: ["info", "Scheduled", <Clock size={14} />],
  processing: ["info", "Sending", <Clock size={14} />], completed: ["ok", "Completed", <CheckCheck size={14} />], paused: ["warn", "Paused", <Pause size={14} />],
  cancelled: ["bad", "Cancelled", <X size={14} />], failed: ["bad", "Failed", <X size={14} />],
  queued: ["info", "Queued", <Clock size={14} />], sending: ["info", "Sending", <Clock size={14} />], accepted: ["info", "Sent to WhatsApp", <Check size={14} />],
  sent: ["info", "Sent", <Check size={14} />], delivered: ["ok", "Delivered", <CheckCheck size={14} />], read: ["ok", "Read", <CheckCheck size={14} />], suppressed: ["warn", "Suppressed", <X size={14} />],
  new: ["info", "New", <Clock size={14} />],
  eligible: ["ok", "Eligible", <Check size={14} />], optedout: ["bad", "Opted out", <X size={14} />], noconsent: ["bad", "No consent", <X size={14} />],
};
export function Chip({ s }: { s: string }) {
  const [tone, label, icon] = MAP[s] ?? ["warn", s, null];
  return <span className={`chip ${tone}`}>{icon}{label}</span>;
}
export function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return <div className="card stat"><small>{label}</small><b>{value}</b>{note && <span>{note}</span>}</div>;
}
export function Err({ msg }: { msg: string }) { return msg ? <div className="err" role="alert">{msg}</div> : null; }
export const fmt = (n: number) => n.toLocaleString("en-IN");
export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export function count(rs: { status: string }[]) { const c: Record<string, number> = {}; rs.forEach(r => { c[r.status] = (c[r.status] ?? 0) + 1; }); return c; }
