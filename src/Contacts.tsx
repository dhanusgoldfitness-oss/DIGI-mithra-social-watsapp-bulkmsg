import { useEffect, useMemo, useState } from "react";
import { Search, Upload, X } from "lucide-react";
import { api, type Contact, type ImportResult } from "./api";
import { Chip, Err, fmt, when } from "./ui";

export const consentKey = (c: Contact) => (c.opted_out_at ? "optedout" : c.whatsapp_opt_in ? "eligible" : "noconsent");

export default function Contacts() {
  const [rows, setRows] = useState<Contact[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(0);
  const [q, setQ] = useState(""); const [filter, setFilter] = useState("all"); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const [importing, setImporting] = useState(false);
  const load = async (p = 0, replace = true) => { setBusy(true); setErr(""); try { const r = await api.contacts(p, 100); setRows(v => (replace ? r.data : [...v, ...r.data])); setTotal(r.total); setPage(p); } catch (e: any) { setErr(e.message); } setBusy(false); };
  useEffect(() => { load(0); }, []);
  const shown = useMemo(() => rows.filter(c => (filter === "all" || consentKey(c) === filter) && (c.display_name + c.phone_e164).toLowerCase().includes(q.toLowerCase())), [rows, q, filter]);
  return <>
    <div className="head"><div><h1>Contacts</h1><p className="sub">{fmt(total)} contacts · only opted-in contacts can receive campaigns</p></div>
      <button className="btn" onClick={() => setImporting(true)}><Upload size={18} />Import contacts</button></div>
    <div className="row">
      <div style={{ position: "relative", flex: 1, minWidth: 220 }}><Search size={16} style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="Search name or phone" value={q} onChange={e => setQ(e.target.value)} aria-label="Search contacts" /></div>
      <select className="input" style={{ width: 190 }} value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by consent"><option value="all">All consent</option><option value="eligible">Eligible</option><option value="optedout">Opted out</option><option value="noconsent">No consent</option></select>
    </div>
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Language</th><th>Consent</th><th>Added consent</th></tr></thead><tbody>
      {shown.map(c => <tr key={c.id}><td><b>{c.display_name || "—"}</b></td><td className="phone">{c.phone_e164}</td><td>{c.language === "kn" ? "Kannada" : "English"}</td>
        <td><Chip s={consentKey(c)} /><div className="cell-sub">{c.consent_source ?? "No source recorded"}</div></td><td>{when(c.consent_at)}</td></tr>)}
      {!shown.length && !busy && <tr><td colSpan={5} className="cell-sub" style={{ textAlign: "center", padding: 32 }}>No contacts match. Import a CSV or Excel file to begin.</td></tr>}
    </tbody></table></div>
    {rows.length < total && <button className="btn sec" style={{ alignSelf: "center" }} disabled={busy} onClick={() => load(page + 1, false)}>Load more ({fmt(total - rows.length)} left)</button>}
    {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => load(0)} />}
  </>;
}

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [res, setRes] = useState<ImportResult | null>(null);
  const run = async () => { if (!file) return; setBusy(true); setErr(""); try { setRes(await api.importContacts(file)); onDone(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return <div className="modalback" onClick={onClose}><div className="card modal" onClick={e => e.stopPropagation()} role="dialog" aria-label="Import contacts">
    <div className="row" style={{ justifyContent: "space-between" }}><h2>Import contacts</h2><button className="iconbtn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
    {!res ? <>
      <div className="drop"><input type="file" accept=".csv,.xlsx" onChange={e => setFile(e.target.files?.[0] ?? null)} aria-label="Choose a CSV or Excel file" />
        <p className="hint">CSV or XLSX, up to 8 MB. Columns: <b>name, phone, language, opt_in, consent_source, consent_at</b></p></div>
      <p className="hint">Contacts without a recorded opt-in and source are left out. A phone number alone is not consent.</p>
      <Err msg={err} />
      <button className="btn" disabled={!file || busy} onClick={run}>{busy ? "Importing…" : "Import file"}</button>
    </> : <>
      <div className="stats" style={{ gridTemplateColumns: "repeat(5,1fr)" }}>
        {([["Rows", res.rows], ["Imported", res.inserted], ["Duplicates", res.duplicates], ["Invalid", res.invalid], ["No consent", res.no_consent]] as const).map(([l, v]) => <div key={l} className="card stat" style={{ padding: 10 }}><small>{l}</small><b style={{ fontSize: 22, lineHeight: "28px" }}>{v}</b></div>)}
      </div>
      {[...res.no_consent_rows, ...res.invalid_rows].length > 0 && <div className="card tablewrap"><table style={{ minWidth: 0 }}><thead><tr><th>Row</th><th>Problem</th></tr></thead><tbody>
        {res.no_consent_rows.map(r => <tr key={"n" + r.row}><td>{r.row}</td><td><Chip s="noconsent" /> <span className="cell-sub">{r.reason}</span></td></tr>)}
        {res.invalid_rows.map(r => <tr key={"i" + r.row}><td>{r.row}</td><td><Chip s="failed" /> <span className="cell-sub">{r.reason}</span></td></tr>)}</tbody></table></div>}
      <button className="btn" onClick={onClose}>Done</button>
    </>}
  </div></div>;
}
