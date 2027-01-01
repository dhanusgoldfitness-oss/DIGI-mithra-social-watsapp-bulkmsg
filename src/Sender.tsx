import { useEffect, useState } from "react";
import { api, type Senders } from "./api";

/** "Send from" picker. Hidden while the account has only one number. An empty value means the default number. */
export default function SenderPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [s, setS] = useState<Senders | null>(null);
  useEffect(() => { api.senders().then(setS).catch(() => setS(null)); }, []);
  if (!s || s.data.length < 2) return null;
  return <label className="field"><span>Send from (WhatsApp number)</span>
    <select className="input" value={value} onChange={e => onChange(e.target.value)}>
      {s.data.map(n => <option key={n.id} value={n.id === s.default_id ? "" : n.id} disabled={!n.verified}>{n.display}{n.name ? ` · ${n.name}` : ""}{n.id === s.default_id ? " (default)" : ""}{n.verified ? "" : " (not verified)"}</option>)}
    </select></label>;
}
