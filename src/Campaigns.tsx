import { useEffect, useState } from "react";
import { MessageSquare, Pause, Play, Plus, ArrowLeft, RefreshCw } from "lucide-react";
import { api, type Campaign } from "./api";
import { Chip, Err, Stat, count, fmt, when } from "./ui";

export function summarize(c: Campaign) {
  const k = count(c.gfk_campaign_recipients ?? []);
  const total = (c.gfk_campaign_recipients ?? []).length;
  const read = k.read ?? 0, delivered = (k.delivered ?? 0) + read, failed = k.failed ?? 0;
  const sent = total - (k.queued ?? 0) - (k.sending ?? 0) - (k.suppressed ?? 0) - failed;
  return { total, read, delivered, failed, sent, pending: (k.queued ?? 0) + (k.sending ?? 0), suppressed: k.suppressed ?? 0 };
}

export default function Campaigns({ onNew }: { onNew: () => void }) {
  const [rows, setRows] = useState<Campaign[]>([]); const [err, setErr] = useState(""); const [open, setOpen] = useState<string | null>(null);
  const load = async () => { try { setRows(await api.campaigns()); setErr(""); } catch (e: any) { setErr(e.message); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!rows.some(r => ["processing", "ready", "scheduled"].includes(r.status))) return; const t = setInterval(load, 5000); return () => clearInterval(t); }, [rows]);
  const cur = rows.find(r => r.id === open);
  if (cur) return <Detail c={cur} onBack={() => setOpen(null)} reload={load} />;
  return <>
    <div className="head"><div><h1>Campaigns</h1><p className="sub">Approved WhatsApp templates sent to people you choose</p></div>
      <button className="btn" onClick={onNew}><Plus size={18} />New campaign</button></div>
    <Err msg={err} />
    <div className="card chatlist">
      {rows.map(c => { const s = summarize(c); return <button key={c.id} className="chat" onClick={() => setOpen(c.id)}>
        <div className="avatar"><MessageSquare size={22} /></div>
        <div className="mid"><b>{c.name}</b><span className="cell-sub">{c.template_name} · {c.category === "MARKETING" ? "Marketing" : "Utility"} · {fmt(c.recipient_count)} recipients</span></div>
        <div className="end"><Chip s={c.status} /><span className="cell-sub">{s.total ? `${fmt(s.delivered)} delivered` : when(c.created_at)}</span></div></button>; })}
      {!rows.length && <div className="pad cell-sub" style={{ textAlign: "center" }}>No campaigns yet. Create your first one.</div>}
    </div>
  </>;
}

function Detail({ c, onBack, reload }: { c: Campaign; onBack: () => void; reload: () => void }) {
  const s = summarize(c); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await fn(); await reload(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const bars: [string, number, string][] = [["Sent", s.sent, "info"], ["Delivered", s.delivered, "ok"], ["Read", s.read, "ok"], ["Failed", s.failed, "bad"]];
  return <>
    <div className="head"><div className="row"><button className="iconbtn" onClick={onBack} aria-label="Back to campaigns"><ArrowLeft size={20} /></button><div><h1>{c.name}</h1><p className="sub">Template <span className="phone">{c.template_name}</span> · {c.template_language_code ?? c.language} · created {when(c.created_at)}</p></div></div>
      <div className="row"><Chip s={c.status} />
        {["processing", "ready", "scheduled"].includes(c.status) && <button className="btn sec" disabled={busy} onClick={() => act(() => api.pause(c.id))}><Pause size={16} />Pause</button>}
        {c.status === "paused" && <button className="btn" disabled={busy} onClick={() => act(() => api.resume(c.id))}><Play size={16} />Resume</button>}
        <button className="iconbtn" onClick={reload} aria-label="Refresh"><RefreshCw size={18} /></button></div></div>
    <Err msg={err} />
    <div className="stats"><Stat label="Recipients" value={fmt(c.recipient_count)} /><Stat label="Delivered" value={fmt(s.delivered)} note={s.sent ? `${Math.round(s.delivered / s.sent * 100)}% of sent` : undefined} /><Stat label="Read" value={fmt(s.read)} note={s.sent ? `${Math.round(s.read / s.sent * 100)}% of sent` : undefined} /><Stat label="Failed" value={fmt(s.failed)} /></div>
    <div className="card pad funnel">
      {bars.map(([l, v, t]) => <div className="fbar" key={l}><b>{l}</b><div className="ftrack"><div className={`ffill ${t}`} style={{ width: `${s.sent ? Math.min(100, v / s.sent * 100) : 0}%` }} /></div><span className="phone">{fmt(v)}{s.sent ? ` · ${Math.round(v / s.sent * 100)}%` : ""}</span></div>)}
      {s.pending > 0 && <p className="hint">{fmt(s.pending)} still waiting to be sent.</p>}
      {s.suppressed > 0 && <p className="hint">{fmt(s.suppressed)} skipped because they opted out before sending.</p>}
      {c.status === "paused" && <p className="hint">Paused. Messages already sent cannot be recalled.</p>}
    </div>
  </>;
}
