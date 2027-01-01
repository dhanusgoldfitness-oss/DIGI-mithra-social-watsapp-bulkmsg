import { useEffect, useState } from "react";
import { api, type Senders } from "./api";

function useSenders() {
  const [s, setS] = useState<Senders | null>(null);
  useEffect(() => { api.senders().then(setS).catch(() => setS(null)); }, []);
  return s;
}

/** "Send from" picker. Hidden while the account has only one number. An empty value means the default number. */
export default function SenderPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const s = useSenders();
  if (!s || s.data.length < 2) return null;
  return <label className="field"><span>Send from (WhatsApp number)</span>
    <select className="input" value={value} onChange={e => onChange(e.target.value)}>
      {s.data.map(n => <option key={n.id} value={n.id === s.default_id ? "" : n.id} disabled={!n.verified}>{n.display}{n.name ? ` · ${n.name}` : ""}{n.id === s.default_id ? " (default)" : ""}{n.verified ? "" : " (not verified)"}</option>)}
    </select></label>;
}

/** Warns when a campaign is bigger than the daily limit of the number it sends from. */
export function LimitNotice({ sender, count }: { sender: string; count: number }) {
  const s = useSenders();
  const n = s?.data.find(x => x.id === (sender || s.default_id));
  const limit = n?.daily_limit ?? null;
  if (!n || !limit || count <= limit) return null;
  return <div className="card pad" style={{ borderColor: "#b4552d" }}>
    <b>This is more than {n.display} can send in a day</b>
    <p className="hint" style={{ margin: "6px 0 0" }}>WhatsApp limits this number to about {limit.toLocaleString("en-IN")} people every 24 hours, and you selected {count.toLocaleString("en-IN")}. Messages above the limit will fail. Send {limit.toLocaleString("en-IN")} or fewer today and the rest tomorrow, for example one batch group at a time.</p></div>;
}
