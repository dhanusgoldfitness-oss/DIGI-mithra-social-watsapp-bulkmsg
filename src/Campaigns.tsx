import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal, Pause, Play, Plus, ArrowLeft, RefreshCw } from "lucide-react";
import { api, type Campaign } from "./api";
import { Chip, Err, Stat, count, fmt, when } from "./ui";

export function summarize(c: Campaign) {
  const k = count(c.gfk_campaign_recipients ?? []);
  const total = (c.gfk_campaign_recipients ?? []).length;
  const read = k.read ?? 0, delivered = (k.delivered ?? 0) + read, failed = k.failed ?? 0;
  const sent = total - (k.queued ?? 0) - (k.sending ?? 0) - (k.suppressed ?? 0) - failed;
  return { total, read, delivered, failed, sent, pending: (k.queued ?? 0) + (k.sending ?? 0), suppressed: k.suppressed ?? 0 };
}

const PAGE = 10;
const pct = (n: number, d: number) => (d ? `${(n / d * 100).toFixed(2)}%` : "0%");
const stamp = (c: Campaign) => { const d = new Date(c.scheduled_at ?? c.created_at); return <>{d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}<div className="cell-sub">{d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</div></>; };

export default function Campaigns({ onNew, query = "" }: { onNew: () => void; query?: string }) {
  const [rows, setRows] = useState<Campaign[]>([]); const [err, setErr] = useState(""); const [open, setOpen] = useState<string | null>(null); const [page, setPage] = useState(0);
  const load = async () => { try { setRows(await api.campaigns()); setErr(""); } catch (e: any) { setErr(e.message); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { setPage(0); }, [query]);
  useEffect(() => { if (!rows.some(r => ["processing", "ready", "scheduled"].includes(r.status))) return; const t = setInterval(load, 5000); return () => clearInterval(t); }, [rows]);
  const cur = rows.find(r => r.id === open);
  const shown = useMemo(() => rows.filter(c => (c.name + c.template_name).toLowerCase().includes(query.toLowerCase())), [rows, query]);
  if (cur) return <Detail c={cur} onBack={() => setOpen(null)} reload={load} />;
  const n = (st: string[]) => rows.filter(r => st.includes(r.status)).length;
  const cards: [string, number, string, string][] = [
    ["Total campaigns", rows.length, "All time", ""], ["Completed", n(["completed"]), pct(n(["completed"]), rows.length), "ok"],
    ["In progress", n(["processing", "ready"]), pct(n(["processing", "ready"]), rows.length), "warn"], ["Scheduled", n(["scheduled"]), pct(n(["scheduled"]), rows.length), "info"], ["Failed", n(["failed"]), pct(n(["failed"]), rows.length), "bad"]];
  const pages = Math.max(1, Math.ceil(shown.length / PAGE)); const cur_ = Math.min(page, pages - 1); const view = shown.slice(cur_ * PAGE, cur_ * PAGE + PAGE);
  const nums = Array.from({ length: pages }, (_, i) => i).filter(i => i < 3 || i === pages - 1 || Math.abs(i - cur_) <= 1);
  return <>
    <div className="page-heading"><div><h1>Broadcast campaigns</h1></div><button className="btn" onClick={onNew}><Plus size={17} />Create campaign</button></div>
    <Err msg={err} />
    <div className="statrow">{cards.map(([l, v, note, tone]) => <div className="card stat" key={l}><small>{l}</small><b>{fmt(v)}</b><span className={`tone ${tone}`}>{note}</span></div>)}</div>
    <div className="card tablecard"><div className="tablehead"><h2>All broadcast campaigns</h2></div>
      <div className="tablewrap"><table className="ctable"><thead><tr><th>Campaign name</th><th>Status</th><th className="num">Messages</th><th className="num">Sent</th><th className="num">Delivered</th><th className="num">Read</th><th className="num">Failed</th><th>Date &amp; time</th><th></th></tr></thead><tbody>
        {view.map(c => { const s = summarize(c); const m = c.recipient_count; return <tr key={c.id} className="clickrow" onClick={() => setOpen(c.id)}>
          <td><b>{c.name}</b><div className="cell-sub">{c.template_name} · {c.category === "MARKETING" ? "Marketing" : "Utility"}</div></td>
          <td><Chip s={c.status} /></td><td className="num">{fmt(m)}</td><td className="num">{fmt(s.sent)}</td>
          <td className="num">{fmt(s.delivered)}<div className="tone ok">{pct(s.delivered, m)}</div></td><td className="num">{fmt(s.read)}<div className="tone info">{pct(s.read, m)}</div></td><td className="num">{fmt(s.failed)}<div className="tone bad">{pct(s.failed, m)}</div></td>
          <td>{stamp(c)}</td><td><button className="iconbtn" aria-label={`Open ${c.name}`} onClick={e => { e.stopPropagation(); setOpen(c.id); }}><MoreHorizontal size={18} /></button></td></tr>; })}
        {!view.length && <tr><td colSpan={9} className="cell-sub" style={{ textAlign: "center", padding: 32 }}>{query ? "No campaigns match your search." : "No campaigns yet. Create your first one."}</td></tr>}
      </tbody></table></div>
      <div className="tablefoot"><span className="cell-sub">Showing {shown.length ? cur_ * PAGE + 1 : 0} to {Math.min(shown.length, cur_ * PAGE + PAGE)} of {fmt(shown.length)} campaigns</span>
        <div className="pager"><button aria-label="Previous page" disabled={cur_ === 0} onClick={() => setPage(cur_ - 1)}><ChevronLeft size={15} /></button>
          {nums.map((i, k) => <span key={i} style={{ display: "contents" }}>{k > 0 && i - nums[k - 1] > 1 && <span className="gap">…</span>}<button className={i === cur_ ? "on" : ""} onClick={() => setPage(i)} aria-label={`Page ${i + 1}`} aria-current={i === cur_ ? "page" : undefined}>{i + 1}</button></span>)}
          <button aria-label="Next page" disabled={cur_ >= pages - 1} onClick={() => setPage(cur_ + 1)}><ChevronRight size={15} /></button></div></div></div>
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
