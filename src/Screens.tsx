import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, RefreshCw, Search, XCircle, CircleHelp } from "lucide-react";
import { api, DEMO, type Campaign, type Contact, type Analytics, type ActivityEvent, type Delivery, type Inbound, type MediaItem, type Suppressed, type SystemStatus, type TemplateInfo } from "./api";
import { ImportPanel, consentKey } from "./Contacts";
import { Chip, Err, Stat, fmt, when } from "./ui";

const Head = ({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub: string; right?: React.ReactNode }) =>
  <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="sub">{sub}</p></div>{right}</div>;
const when2 = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");

/* ---------- Import contacts ---------- */
export function ImportPage({ onDone }: { onDone: () => void }) {
  return <><Head eyebrow="CONTACTS" title="Import contacts" sub="Upload a CSV or Excel file. Every row needs a recorded opt-in and where it came from." />
    <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 760 }}><ImportPanel onDone={onDone} /></div></>;
}

/* ---------- Message templates ---------- */
export function TemplatesPage() {
  const [rows, setRows] = useState<TemplateInfo[]>([]); const [err, setErr] = useState(""); const [q, setQ] = useState(""); const [busy, setBusy] = useState(true);
  const load = () => { setBusy(true); setErr(""); api.templates().then(setRows).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  const shown = useMemo(() => rows.filter(t => (t.name + t.body).toLowerCase().includes(q.toLowerCase())), [rows, q]);
  return <><Head eyebrow="CAMPAIGNS" title="Message templates" sub="Approved Meta templates only. Unapproved templates can't be sent." right={<button className="btn sec" onClick={load} disabled={busy}><RefreshCw size={16} />Refresh</button>} />
    <div style={{ position: "relative", maxWidth: 420 }}><Search size={16} style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="Search templates" value={q} onChange={e => setQ(e.target.value)} aria-label="Search templates" /></div>
    <Err msg={err} />
    <div className="module-grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))" }}>
      {shown.map(t => <div className="card pad" key={t.name + t.language} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><b className="phone">{t.name}</b><span className={`chip ${t.category === "MARKETING" ? "info" : "ok"}`}>{t.category === "MARKETING" ? "Marketing" : t.category === "UTILITY" ? "Utility" : "Auth"}</span></div>
        <div className="cell-sub">{t.language} · {t.body_params} variable{t.body_params === 1 ? "" : "s"} · header {t.header_format.toLowerCase()}{t.buttons.length ? ` · buttons: ${t.buttons.join(", ")}` : ""}</div>
        <div className="bubble" style={{ alignSelf: "stretch", maxWidth: "100%", borderRadius: 10 }}>{t.body || "—"}</div>
        {t.footer && <div className="cell-sub">{t.footer}</div>}
        {t.unsupported && <div className="chip warn">{t.unsupported}</div>}
      </div>)}
      {!shown.length && !busy && !err && <div className="cell-sub">No approved templates found.</div>}
    </div></>;
}

/* ---------- Consent & suppression ---------- */
export function ConsentPage() {
  const [contacts, setContacts] = useState<Contact[]>([]); const [sup, setSup] = useState<Suppressed[]>([]); const [err, setErr] = useState("");
  useEffect(() => { Promise.all([api.contacts(0, 100), api.suppression()]).then(([c, s]) => { setContacts(c.data); setSup(s); }).catch(e => setErr(e.message)); }, []);
  const opted = contacts.filter(c => consentKey(c) === "optedout"), no = contacts.filter(c => consentKey(c) === "noconsent"), ok = contacts.filter(c => consentKey(c) === "eligible");
  return <><Head eyebrow="CONTACTS" title="Consent & suppression" sub="Who can be messaged, how they agreed, and who must never be messaged." />
    <Err msg={err} />
    <div className="stats"><Stat label="Opted in" value={fmt(ok.length)} /><Stat label="Opted out" value={fmt(opted.length)} /><Stat label="No consent" value={fmt(no.length)} /><Stat label="Suppression list" value={fmt(sup.length)} note="Blocked even if re-added" /></div>
    <div className="card"><div className="pad"><h2 style={{ fontSize: 17 }}>Suppression list</h2><p className="hint" style={{ margin: 0 }}>Numbers that replied STOP. They are checked again right before every message.</p></div>
      <div className="tablewrap"><table><thead><tr><th>Number</th><th>Reason</th><th>Since</th></tr></thead><tbody>
        {sup.map(s => <tr key={s.id}><td className="phone">{s.phone_e164}</td><td>{s.reason.replace("inbound_", "Replied ").replace("_", " ")}</td><td>{when(s.created_at)}</td></tr>)}
        {!sup.length && <tr><td colSpan={3} className="cell-sub" style={{ textAlign: "center", padding: 24 }}>Nobody has opted out yet.</td></tr>}</tbody></table></div></div>
    <div className="card"><div className="pad"><h2 style={{ fontSize: 17 }}>Consent evidence</h2><p className="hint" style={{ margin: 0 }}>The first 100 contacts, with how and when each agreed.</p></div>
      <div className="tablewrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Status</th><th>Source</th><th>Consent date</th><th>Opted out</th></tr></thead><tbody>
        {contacts.map(c => <tr key={c.id}><td><b>{c.display_name || "—"}</b></td><td className="phone">{c.phone_e164}</td><td><Chip s={consentKey(c)} /></td><td>{c.consent_source ?? "—"}</td><td>{when(c.consent_at)}</td><td>{when(c.opted_out_at)}</td></tr>)}</tbody></table></div></div></>;
}

/* ---------- Delivery monitor ---------- */
export function DeliveryPage() {
  const [rows, setRows] = useState<Delivery[]>([]); const [total, setTotal] = useState(0); const [status, setStatus] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const load = () => { setBusy(true); setErr(""); api.deliveries("", status).then(r => { setRows(r.data); setTotal(r.total); }).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, [status]);
  useEffect(() => { const t = setInterval(load, 10000); return () => clearInterval(t); }, [status]);
  return <><Head eyebrow="MESSAGING" title="Delivery monitor" sub={`${fmt(total)} messages${status ? ` with status “${status}”` : ""} · refreshes every 10 seconds`}
    right={<div className="row"><select className="input" style={{ width: 170 }} value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option>{["queued", "sending", "accepted", "sent", "delivered", "read", "failed", "suppressed"].map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select><button className="iconbtn" onClick={load} aria-label="Refresh"><RefreshCw size={18} /></button></div>} />
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>Contact</th><th>Campaign</th><th>Status</th><th>Updated</th><th>Detail</th></tr></thead><tbody>
      {rows.map(d => <tr key={d.id}><td><b>{d.gfk_contacts?.display_name || "—"}</b><div className="cell-sub phone">{d.gfk_contacts?.phone_e164}</div></td><td>{d.gfk_campaigns?.name}</td><td><Chip s={d.status} /></td><td>{when2(d.updated_at)}</td>
        <td>{d.status === "failed" ? <span className="cell-sub">{d.error_code ? `Error ${d.error_code}: ` : ""}{d.error_message ?? "No reason recorded"}</span> : <span className="cell-sub phone">{d.provider_message_id ?? "—"}</span>}</td></tr>)}
      {!rows.length && !busy && <tr><td colSpan={5} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No messages yet.</td></tr>}</tbody></table></div></>;
}

/* ---------- Incoming messages ---------- */
export function InboxPage() {
  const [rows, setRows] = useState<Inbound[]>([]); const [total, setTotal] = useState(0); const [unreviewed, setUnreviewed] = useState(0);
  const [filter, setFilter] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const load = () => { setBusy(true); setErr(""); api.inbound(filter).then(r => { setRows(r.data); setTotal(r.total); setUnreviewed(r.unreviewed); }).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, [filter]);
  useEffect(() => { const t = setInterval(load, 15000); return () => clearInterval(t); }, [filter]);
  const mark = (ids: string[], reviewed: boolean) => api.reviewInbound(ids, reviewed).then(load).catch(e => setErr(e.message));
  const open = rows.filter(r => !r.reviewed).map(r => r.id);
  return <><Head eyebrow="MESSAGING" title="Incoming messages" sub={`${fmt(unreviewed)} to review · replies from your contacts, refreshed every 15 seconds`}
    right={<div className="row"><select className="input" style={{ width: 170 }} value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter messages"><option value="">All messages</option><option value="unreviewed">To review</option><option value="optout">Opt-out requests</option></select>
      <button className="btn sec" disabled={!open.length} onClick={() => mark(open, true)}>Mark all reviewed</button><button className="iconbtn" onClick={load} aria-label="Refresh"><RefreshCw size={18} /></button></div>} />
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>From</th><th>Message</th><th>Received</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.map(m => <tr key={m.id} style={m.reviewed ? { opacity: 0.7 } : undefined}>
        <td><b>{m.gfk_contacts?.display_name || m.profile_name || "—"}</b><div className="cell-sub phone">+{m.from_phone}</div></td>
        <td style={{ maxWidth: 420 }}>{m.body || <span className="cell-sub">({m.msg_type})</span>}{m.msg_type !== "text" && m.body && <div className="cell-sub">{m.msg_type}</div>}</td>
        <td>{when2(m.received_at)}</td>
        <td>{m.is_opt_out ? <Chip s="optedout" /> : m.reviewed ? <span className="cell-sub">Reviewed</span> : <Chip s="new" />}</td>
        <td><button className="btn sec" onClick={() => mark([m.id], !m.reviewed)}>{m.reviewed ? "Undo" : "Mark reviewed"}</button></td></tr>)}
      {!rows.length && !busy && <tr><td colSpan={5} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No replies yet. Messages from your contacts appear here, and STOP requests are applied automatically.</td></tr>}</tbody></table></div>
    <p className="cell-sub" style={{ marginTop: 12 }}>{fmt(total)} messages in total. Only replies from people in your contact list, and opt-out requests, are kept. Chats from your other WhatsApp automation are not copied here.</p></>;
}

/* ---------- Festival & special offers ---------- */
type Occasion = { key: string; name: string; date: string; fixed: boolean; note: string };
const OCCASIONS: Occasion[] = [
  { key: "ny", name: "New Year", date: "2027-01-01", fixed: true, note: "Membership offers and resolution packs" },
  { key: "sankranti", name: "Makar Sankranti", date: "2027-01-14", fixed: true, note: "Harvest festival greetings" },
  { key: "republic", name: "Republic Day", date: "2027-01-26", fixed: true, note: "Patriotic offer or free trial day" },
  { key: "women", name: "Women’s Day", date: "2027-03-08", fixed: true, note: "Ladies batch and offers" },
  { key: "shivaratri", name: "Maha Shivaratri", date: "2027-03-06", fixed: false, note: "Greetings only" },
  { key: "holi", name: "Holi", date: "2027-03-22", fixed: false, note: "Greetings and a fresh-start offer" },
  { key: "ugadi", name: "Ugadi (Kannada New Year)", date: "2027-04-07", fixed: false, note: "Send in Kannada; new-year membership offer" },
  { key: "yoga", name: "International Yoga Day", date: "2027-06-21", fixed: true, note: "Yoga and wellness classes" },
  { key: "independence", name: "Independence Day", date: "2027-08-15", fixed: true, note: "Freedom offer" },
  { key: "ganesh", name: "Ganesh Chaturthi", date: "2027-09-05", fixed: false, note: "Greetings" },
  { key: "dussehra", name: "Dussehra", date: "2027-10-08", fixed: false, note: "Greetings and renewals offer" },
  { key: "diwali", name: "Diwali", date: "2027-10-29", fixed: false, note: "Biggest offer of the year; send early" },
  { key: "rajyotsava", name: "Kannada Rajyotsava", date: "2027-11-01", fixed: true, note: "Send in Kannada" },
  { key: "xmas", name: "Christmas", date: "2027-12-25", fixed: true, note: "Greetings and year-end offer" },
];
const LEAD_DAYS = 5;
export function OffersPage({ onPlan }: { onPlan: (name: string) => void }) {
  const [dates, setDates] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem("gfk_offer_dates") ?? "{}"); } catch { return {}; } });
  const setDate = (k: string, v: string) => { const n = { ...dates, [k]: v }; setDates(n); localStorage.setItem("gfk_offer_dates", JSON.stringify(n)); };
  const today = new Date().toISOString().slice(0, 10);
  const rows = OCCASIONS.map(o => ({ ...o, date: dates[o.key] || o.date })).sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = rows.filter(r => r.date >= today); const past = rows.filter(r => r.date < today);
  const days = (d: string) => Math.round((+new Date(d) - +new Date(today)) / 86400000);
  const line = (o: Occasion & { date: string }) => { const n = days(o.date); const soon = n <= LEAD_DAYS + 9;
    return <tr key={o.key}><td><b>{o.name}</b><div className="cell-sub">{o.note}</div></td>
      <td><input className="input" type="date" value={o.date} onChange={e => setDate(o.key, e.target.value)} style={{ width: 160 }} aria-label={`${o.name} date`} />{!o.fixed && <div className="cell-sub">Date varies by calendar. Please confirm.</div>}</td>
      <td>{n < 0 ? <span className="cell-sub">Passed</span> : n === 0 ? <Chip s="new" /> : <span className={soon ? "" : "cell-sub"}>{soon ? <b>in {n} days</b> : `in ${n} days`}</span>}</td>
      <td><button className="btn sec" onClick={() => onPlan(`${o.name} offer ${o.date.slice(0, 4)}`)}>Plan campaign</button></td></tr>; };
  return <><Head eyebrow="CAMPAIGNS" title="Festival & special offers" sub={`A calendar of occasions for 2027. Plan a campaign about ${LEAD_DAYS} days ahead so approved templates are ready.`} />
    <div className="card tablewrap"><table><thead><tr><th>Occasion</th><th>Date</th><th>When</th><th></th></tr></thead><tbody>{upcoming.map(line)}
      {!upcoming.length && <tr><td colSpan={4} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No upcoming occasions left in this list.</td></tr>}
      {past.length > 0 && <tr><td colSpan={4} className="cell-sub" style={{ paddingTop: 20 }}>Passed this year</td></tr>}{past.map(line)}</tbody></table></div>
    <p className="cell-sub" style={{ marginTop: 12 }}>“Plan campaign” opens Create campaign with a name filled in. You still choose the approved template and the opted-in recipients, and nothing is sent until you confirm. Festival dates you change here are saved in this browser.</p></>;
}

/* ---------- Activity & audit logs ---------- */
const KIND: Record<string, string> = { campaign: "Campaign", contact: "Contact", suppression: "Blocked", optout: "Opt-out", reply: "Reply" };
export function LogsPage() {
  const [rows, setRows] = useState<ActivityEvent[]>([]); const [kind, setKind] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const load = () => { setBusy(true); setErr(""); api.activity().then(r => setRows(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  const shown = rows.filter(r => !kind || r.kind === kind);
  return <><Head eyebrow="SYSTEM" title="Activity & audit logs" sub="Recent campaigns, contacts added, opt-outs and replies, newest first." right={<div className="row"><select className="input" style={{ width: 170 }} value={kind} onChange={e => setKind(e.target.value)} aria-label="Filter activity"><option value="">All activity</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="iconbtn" onClick={load} aria-label="Refresh"><RefreshCw size={18} /></button></div>} />
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>When</th><th>Type</th><th>Activity</th></tr></thead><tbody>
      {shown.map(r => <tr key={r.id}><td style={{ whiteSpace: "nowrap" }}>{when2(r.at)}</td><td><span className="chip info">{KIND[r.kind] ?? r.kind}</span></td><td><b>{r.title}</b><div className="cell-sub">{r.detail}</div></td></tr>)}
      {!shown.length && !busy && <tr><td colSpan={3} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No activity yet.</td></tr>}</tbody></table></div>
    <p className="cell-sub" style={{ marginTop: 12 }}>This is built from your own data, so it shows what happened, not which sign-in did it. A full sign-in audit trail is a later addition.</p></>;
}

/* ---------- Live conversations (view-only) ---------- */
export function ConversationsPage() {
  const [rows, setRows] = useState<Inbound[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true); const [sel, setSel] = useState("");
  const load = () => { setBusy(true); setErr(""); api.inbound("").then(r => setRows(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  useEffect(() => { const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  const threads = useMemo(() => { const m = new Map<string, Inbound[]>(); rows.forEach(r => m.set(r.from_phone, [...(m.get(r.from_phone) ?? []), r])); return [...m.entries()].map(([phone, msgs]) => ({ phone, msgs: msgs.sort((a, b) => +new Date(a.received_at) - +new Date(b.received_at)) })).sort((a, b) => +new Date(b.msgs[b.msgs.length - 1].received_at) - +new Date(a.msgs[a.msgs.length - 1].received_at)); }, [rows]);
  const cur = threads.find(t => t.phone === sel) ?? threads[0];
  const nameOf = (msgs: Inbound[]) => msgs[0].gfk_contacts?.display_name || msgs[0].profile_name || "+" + msgs[0].from_phone;
  return <><Head eyebrow="MESSAGING" title="Live conversations" sub="Replies grouped by customer. View only: reply from the WhatsApp Business app on your phone." right={<button className="iconbtn" onClick={load} aria-label="Refresh"><RefreshCw size={18} /></button>} />
    <Err msg={err} />
    {!threads.length && !busy ? <div className="card pad cell-sub" style={{ textAlign: "center" }}>No conversations yet. When a contact replies, the thread appears here.</div> :
    <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 320px) 1fr", gap: 16, alignItems: "start" }}>
      <div className="card" style={{ padding: 8 }}>{threads.map(t => { const last = t.msgs[t.msgs.length - 1]; const on = t.phone === cur?.phone;
        return <button key={t.phone} className={"nav-item" + (on ? " active" : "")} style={{ width: "100%", height: "auto", flexDirection: "column", alignItems: "flex-start", padding: "10px 12px" }} onClick={() => setSel(t.phone)}>
          <b>{nameOf(t.msgs)}</b><span className="cell-sub" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{last.body || `(${last.msg_type})`}</span></button>; })}</div>
      {cur && <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div><b>{nameOf(cur.msgs)}</b><div className="cell-sub phone">+{cur.phone}</div></div>
        {cur.msgs.map(m => <div key={m.id} style={{ alignSelf: "flex-start", maxWidth: "80%", background: "var(--card2, #1d2a3a)", borderRadius: 12, padding: "8px 12px" }}>
          <div>{m.body || <span className="cell-sub">({m.msg_type})</span>}</div><div className="cell-sub" style={{ fontSize: 11, marginTop: 4 }}>{when2(m.received_at)}{m.is_opt_out ? " · opt-out" : ""}</div></div>)}
        <p className="cell-sub">Only the customer’s messages are shown. Sending a free-form reply from here is not built.</p></div>}
    </div>}</>;
}

/* ---------- Media library ---------- */
export function MediaPage() {
  const [rows, setRows] = useState<MediaItem[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  useEffect(() => { api.media().then(r => setRows(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)); }, []);
  return <><Head eyebrow="CAMPAIGNS" title="Media library" sub="Images, videos and documents you have already used in campaigns. Re-use a link when you create the next one." />
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>Preview</th><th>Link</th><th>Used</th><th>Last used</th></tr></thead><tbody>
      {rows.map(m => <tr key={m.url}><td style={{ width: 90 }}>{m.type === "image" ? <img src={m.url} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} /> : <span className="chip info">{m.type}</span>}</td>
        <td style={{ maxWidth: 360, wordBreak: "break-all" }}><span className="cell-sub phone">{m.url}</span><div className="cell-sub">{m.campaigns.join(", ")}</div></td><td>{m.uses}×</td><td>{when2(m.last_used)}</td></tr>)}
      {!rows.length && !busy && <tr><td colSpan={4} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No media used yet. Campaigns with an image, video or document header will list it here.</td></tr>}</tbody></table></div>
    <p className="cell-sub" style={{ marginTop: 12 }}>Uploading files from here is not built yet. Host the file at a public https link and paste it into the campaign.</p></>;
}

/* ---------- Analytics & reports ---------- */
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
export function AnalyticsPage() {
  const [days, setDays] = useState(30); const [d, setD] = useState<Analytics | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  useEffect(() => { setBusy(true); setErr(""); api.analytics(days).then(setD).catch(e => setErr(e.message)).finally(() => setBusy(false)); }, [days]);
  const t = d?.totals; const max = Math.max(1, ...(d?.daily.map(x => x.sent) ?? [1]));
  const csv = () => { if (!d) return; const rows = [["Campaign", "Template", "Created", "Recipients", "Sent", "Delivered", "Read", "Failed", "Suppressed", "Delivered %", "Read %"], ...d.campaigns.map(c => [c.name, c.template_name, c.created_at.slice(0, 10), c.recipients, c.sent, c.delivered, c.read, c.failed, c.suppressed, pct(c.delivered, c.sent), pct(c.read, c.delivered)])];
    const text = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `gfk-campaign-report-${days}d.csv`; a.click(); };
  return <><Head eyebrow="OVERVIEW" title="Analytics & reports" sub="How your real campaigns performed. Dry runs and test campaigns are left out."
    right={<div className="row"><select className="input" style={{ width: 160 }} value={days} onChange={e => setDays(Number(e.target.value))} aria-label="Period">{[7, 30, 90, 365].map(n => <option key={n} value={n}>Last {n} days</option>)}</select><button className="btn sec" disabled={!d?.campaigns.length} onClick={csv}>Download CSV</button></div>} />
    <Err msg={err} />
    {t && <>
      <div className="stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 16 }}>
        <Stat label="Messages sent" value={fmt(t.sent)} note={`${fmt(t.recipients)} recipients`} />
        <Stat label="Delivered" value={fmt(t.delivered)} note={`${pct(t.delivered, t.sent)} of sent`} />
        <Stat label="Read" value={fmt(t.read)} note={`${pct(t.read, t.delivered)} of delivered`} />
        <Stat label="Failed" value={fmt(t.failed)} note={`${pct(t.failed, t.recipients)} of recipients`} />
        <Stat label="Replies" value={fmt(d!.replies)} note={`${fmt(d!.optouts)} opt-outs`} />
      </div>
      <div className="card pad" style={{ marginBottom: 16 }}><h2 style={{ fontSize: 17, marginBottom: 12 }}>Messages sent per day</h2>
        {d!.daily.length ? <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 140 }} role="img" aria-label="Messages sent per day">
          {d!.daily.map(x => <div key={x.date} style={{ flex: 1, minWidth: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }} title={`${x.date}: ${x.sent}`}>
            <span className="cell-sub" style={{ fontSize: 10 }}>{x.sent}</span><div style={{ width: "100%", height: `${Math.max(4, (x.sent / max) * 100)}%`, background: "var(--green)", borderRadius: 4 }} /></div>)}</div>
          : <span className="cell-sub">No live messages in this period.</span>}
        {!!d!.daily.length && <div className="row" style={{ justifyContent: "space-between" }}><span className="cell-sub">{d!.daily[0].date}</span><span className="cell-sub">{d!.daily[d!.daily.length - 1].date}</span></div>}</div>
      <div className="card tablewrap" style={{ marginBottom: 16 }}><table><thead><tr><th>Campaign</th><th>Sent</th><th>Delivered</th><th>Read</th><th>Failed</th></tr></thead><tbody>
        {d!.campaigns.map(c => <tr key={c.id}><td><b>{c.name}</b><div className="cell-sub phone">{c.template_name} · {when(c.created_at)}</div></td><td>{fmt(c.sent)}</td><td>{fmt(c.delivered)} <span className="cell-sub">{pct(c.delivered, c.sent)}</span></td><td>{fmt(c.read)} <span className="cell-sub">{pct(c.read, c.delivered)}</span></td><td>{fmt(c.failed)}</td></tr>)}
        {!d!.campaigns.length && !busy && <tr><td colSpan={5} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>No live campaigns in this period yet.</td></tr>}</tbody></table></div>
      {!!d!.failures.length && <div className="card pad"><h2 style={{ fontSize: 17, marginBottom: 8 }}>Why messages failed</h2>{d!.failures.map(f => <div key={f.reason} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderTop: "1px solid var(--line)" }}><span>{f.reason}</span><b>{fmt(f.count)}</b></div>)}</div>}
      {d!.hidden_test_campaigns > 0 && <p className="cell-sub" style={{ marginTop: 12 }}>{d!.hidden_test_campaigns} test or dry-run campaign{d!.hidden_test_campaigns === 1 ? " is" : "s are"} not counted here. “Per day” uses the day each message was queued.</p>}
    </>}
    {busy && !d && <div className="card pad cell-sub">Loading…</div>}</>;
}

/* ---------- Scheduled campaigns ---------- */
export function ScheduledPage({ go }: { go: (t: "campaigns") => void }) {
  const [rows, setRows] = useState<Campaign[]>([]); const [err, setErr] = useState("");
  useEffect(() => { api.campaigns().then(c => setRows(c.filter(x => x.scheduled_at && ["scheduled", "ready", "paused", "draft"].includes(x.status)).sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!)))).catch(e => setErr(e.message)); }, []);
  return <><Head eyebrow="CAMPAIGNS" title="Scheduled campaigns" sub="Campaigns waiting for their send time. Open a campaign to pause it before it goes out." />
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>Campaign</th><th>Sends at</th><th>Recipients</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.map(c => <tr key={c.id}><td><b>{c.name}</b><div className="cell-sub phone">{c.template_name}</div></td><td>{when2(c.scheduled_at)}</td><td>{fmt(c.recipient_count)}</td><td><Chip s={c.status} /></td><td><button className="btn sec" onClick={() => go("campaigns")}>Manage</button></td></tr>)}
      {!rows.length && <tr><td colSpan={5} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>Nothing scheduled. Pick a send time when you create a campaign.</td></tr>}</tbody></table></div></>;
}

/* ---------- WhatsApp API + System health ---------- */
function useSystem() {
  const [s, setS] = useState<SystemStatus | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const load = () => { setBusy(true); setErr(""); api.system().then(setS).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  return { s, err, busy, load };
}
const Row = ({ label, ok, detail }: { label: string; ok: boolean | null | undefined; detail?: React.ReactNode }) =>
  <div className="settingrow" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1px solid var(--line)" }}>
    {ok === null || ok === undefined ? <CircleHelp size={20} color="var(--muted)" /> : ok ? <CheckCircle2 size={20} color="var(--green)" /> : <XCircle size={20} color="var(--bad)" />}
    <b style={{ flex: 1 }}>{label}</b><span className="cell-sub">{detail}</span></div>;

export function ConnectionPage() {
  const { s, err, busy, load } = useSystem();
  return <><Head eyebrow="SYSTEM" title="WhatsApp API" sub="Connection to Meta. Secret values are never shown, only whether they are set." right={<button className="btn sec" onClick={load} disabled={busy}><RefreshCw size={16} />Check again</button>} />
    <Err msg={err} />
    {s && <><div className="card pad">
      <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ fontSize: 17 }}>Sending mode</h2>{s.dry_run ? <span className="chip warn">Dry run · nothing is sent</span> : <span className="chip ok">Live · messages are sent</span>}</div>
      <p className="hint" style={{ margin: "6px 0 0" }}>{s.dry_run ? "Campaigns complete without calling WhatsApp. Safe for testing." : "Campaigns send real WhatsApp messages."}</p></div>
      <div className="card pad"><h2 style={{ fontSize: 17, marginBottom: 6 }}>Connection</h2>
        <Row label="Access token" ok={s.config.access_token} detail={s.config.access_token ? "Set" : "Missing"} />
        <Row label="Business account ID (template list)" ok={s.config.business_account_id} detail={s.config.business_account_id ? "Set" : "Missing"} />
        <Row label="Webhook app secret" ok={s.config.app_secret} detail={s.config.app_secret ? "Set" : "Missing"} />
        <Row label="Webhook verify token" ok={s.config.verify_token} detail={s.config.verify_token ? "Set" : "Missing"} />
        <Row label="Sender phone number ID" ok={!!s.sender_phone_number_id} detail={<span className="phone">{s.sender_phone_number_id ?? "Missing"}</span>} />
        <Row label="Last webhook received" ok={s.last_webhook ? true : null} detail={s.last_webhook ? `${s.last_webhook.event_type} · ${when2(s.last_webhook.received_at)}` : "None yet. Set the callback URL in Meta."} />
        <Row label="Graph API version" ok={true} detail={s.graph_version} /></div>
      <div className="card pad"><h2 style={{ fontSize: 17 }}>Webhook address for Meta</h2><p className="hint">Callback URL</p><code className="phone">{DEMO ? "https://…/webhooks/whatsapp" : `${(import.meta.env.VITE_API_URL as string) ?? ""}/webhooks/whatsapp`}</code><p className="hint">Subscribe to the <b>messages</b> field. The verify token is the one saved in the server settings.</p></div></>}</>;
}

export function HealthPage() {
  const { s, err, busy, load } = useSystem();
  useEffect(() => { const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  return <><Head eyebrow="SYSTEM" title="System health" sub="Live checks of the parts that deliver your messages." right={<button className="btn sec" onClick={load} disabled={busy}><RefreshCw size={16} />Check now</button>} />
    <Err msg={err} />
    {s && <><div className="card pad"><Row label="API" ok={true} detail="Responding" />
      <Row label="Database" ok={s.database.ok} detail={s.database.ok ? `${s.database.ms} ms` : s.database.error} />
      <Row label="Redis" ok={s.redis.ok} detail={s.redis.ok ? `${s.redis.ms} ms` : s.redis.error} />
      <Row label="Queue" ok={s.queue.ok} detail={s.queue.ok ? "Connected" : s.queue.error} />
      <Row label="Sending worker" ok={s.worker.ok} detail={s.worker.ok === null ? "Could not tell" : s.worker.ok ? `${s.worker.count} running` : "Not running. Campaigns will wait."} />
      <Row label="Last webhook" ok={s.last_webhook ? true : null} detail={s.last_webhook ? when2(s.last_webhook.received_at) : "None yet"} /></div>
      {s.queue.counts && <div className="stats">{Object.entries(s.queue.counts).slice(0, 4).map(([k, v]) => <Stat key={k} label={k} value={fmt(v)} />)}</div>}
      <p className="hint">Checked {when2(s.checked_at)} · refreshes every 15 seconds</p></>}</>;
}

/* ---------- Settings ---------- */
export function SettingsPage({ email }: { email: string }) {
  return <><Head eyebrow="SYSTEM" title="Settings" sub="Read-only for now. Preferences you can change will arrive with the next release." />
    <div className="card pad" style={{ maxWidth: 640 }}>
      {[["Signed in as", email || "—"], ["Time zone", "Asia/Kolkata (IST)"], ["Default message language", "English (Kannada per contact)"], ["Access", "Owner only. Other accounts are refused by the server."], ["Business", "Gold Fitness Kengeri"]].map(([k, v]) =>
        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "12px 0", borderTop: "1px solid var(--line)" }}><span className="cell-sub">{k}</span><b style={{ textAlign: "right" }}>{v}</b></div>)}</div></>;
}

