import { useEffect, useMemo, useState } from "react";
import { Pencil, Search, Trash2, Upload, UserPlus, X } from "lucide-react";
import { api, type Contact, type ImportResult } from "./api";
import { Chip, Err, fmt, when } from "./ui";

export const consentKey = (c: Contact) => (c.opted_out_at ? "optedout" : c.whatsapp_opt_in ? "eligible" : "noconsent");

const rupee = (n: number | null | undefined) => (n == null ? "" : "₹" + n.toLocaleString("en-IN"));
export const pkgLine = (c: Contact) => [c.membership_expires_on ? "Expires " + when(c.membership_expires_on + "T00:00:00") : "", c.plan_amount != null ? rupee(c.plan_amount) : "", c.pending_amount ? "Pending " + rupee(c.pending_amount) : ""].filter(Boolean).join(" · ");

export default function Contacts({ query = "" }: { query?: string }) {
  const [rows, setRows] = useState<Contact[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(0);
  const [q, setQ] = useState(query); useEffect(() => setQ(query), [query]); const [filter, setFilter] = useState("all"); const [sort, setSort] = useState<"recent" | "gym">("gym"); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState<Contact | null>(null); const [importing, setImporting] = useState(false); const [adding, setAdding] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set()); const [confirmDel, setConfirmDel] = useState(false);
  const toggle = (id: string) => setSel(v => { const n = new Set(v); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const load = async (p = 0, replace = true, term = q, order = sort) => { setBusy(true); setErr(""); try { const r = await api.contacts(p, 100, term, order); setRows(v => (replace ? r.data : [...v, ...r.data])); setTotal(r.total); setPage(p); } catch (e: any) { setErr(e.message); } setBusy(false); };
  useEffect(() => { const t = setTimeout(() => load(0, true, q, sort), q ? 300 : 0); return () => clearTimeout(t); }, [q, sort]);
  const shown = useMemo(() => rows.filter(c => filter === "all" || consentKey(c) === filter), [rows, filter]);
  return <>
    <div className="head"><div><h1>Contacts</h1><p className="sub">{fmt(total)} contacts · only opted-in contacts can receive campaigns</p></div>
      <div className="row"><button className="btn sec" onClick={() => setAdding(true)}><UserPlus size={18} />Add contact</button><button className="btn" onClick={() => setImporting(true)}><Upload size={18} />Import contacts</button></div></div>
    {sel.size > 0 && <div className="confirmbar" style={{ position: "static" }}><b>{sel.size} selected</b><div className="row"><button className="btn sec" onClick={() => setSel(new Set())}>Clear</button><button className="btn bad" onClick={() => setConfirmDel(true)}><Trash2 size={16} />Delete</button></div></div>}
    <div className="row">
      <div style={{ position: "relative", flex: 1, minWidth: 220 }}><Search size={16} style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="Search name, phone or gym ID" value={q} onChange={e => setQ(e.target.value)} aria-label="Search by name, phone or gym ID" /></div>
      <select className="input" style={{ width: 170 }} value={sort} onChange={e => setSort(e.target.value as "recent" | "gym")} aria-label="Sort contacts"><option value="gym">Sort: Gym ID</option><option value="recent">Sort: Newest added</option></select>
      <select className="input" style={{ width: 190 }} value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by consent"><option value="all">All consent</option><option value="eligible">Eligible</option><option value="optedout">Opted out</option><option value="noconsent">No consent</option></select>
    </div>
    <Err msg={err} />
    <div className="card tablewrap"><table><thead><tr><th style={{ width: 44 }}><input type="checkbox" aria-label="Select all shown" checked={shown.length > 0 && shown.every(c => sel.has(c.id))} onChange={e => setSel(e.target.checked ? new Set(shown.map(c => c.id)) : new Set())} /></th><th>Sr</th><th>Gym ID</th><th>Name</th><th>Phone</th><th>Package</th><th>Language</th><th>Consent</th><th>Added consent</th></tr></thead><tbody>
      {shown.map((c, i) => <tr key={c.id}><td><input type="checkbox" checked={sel.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.display_name || c.phone_e164}`} /></td><td className="cell-sub">{i + 1}</td><td className="phone">{c.gym_member_id || "—"}</td><td><button type="button" className="editlink" onClick={() => setEditing(c)} aria-label={`Edit ${c.display_name || c.phone_e164}`}><b>{c.display_name || "—"}</b><Pencil size={13} /></button></td><td className="phone">{c.phone_e164}</td><td>{c.plan_name ? <><b>{c.plan_name}</b><div className="cell-sub">{pkgLine(c)}</div></> : <span className="cell-sub">—</span>}</td><td>{c.language === "kn" ? "Kannada" : "English"}</td>
        <td><Chip s={consentKey(c)} /><div className="cell-sub">{c.consent_source ?? "No source recorded"}</div></td><td>{when(c.consent_at)}</td></tr>)}
      {!shown.length && !busy && <tr><td colSpan={10} className="cell-sub" style={{ textAlign: "center", padding: 32 }}>No contacts match. Import a CSV or Excel file to begin.</td></tr>}
    </tbody></table></div>
    {rows.length < total && <button className="btn sec" style={{ alignSelf: "center" }} disabled={busy} onClick={() => load(page + 1, false, q)}>Load more ({fmt(total - rows.length)} left)</button>}
    {editing && <EditModal contact={editing} onClose={() => setEditing(null)} onDone={c => { setRows(v => v.map(x => (x.id === c.id ? { ...x, ...c } : x))); setEditing(null); }} />}
    {adding && <AddModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(0); }} />}
    {confirmDel && <DeleteModal count={sel.size} onClose={() => setConfirmDel(false)} onDone={() => { setConfirmDel(false); setSel(new Set()); load(0); }} ids={[...sel]} />}
    {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => load(0)} />}
  </>;
}

export function ImportPanel({ onDone, onClose }: { onDone: () => void; onClose?: () => void }) {
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [res, setRes] = useState<ImportResult | null>(null);
  const run = async () => { if (!file) return; setBusy(true); setErr(""); try { setRes(await api.importContacts(file)); onDone(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return !res ? <>
      <div className="drop"><input type="file" accept=".csv,.xlsx" onChange={e => setFile(e.target.files?.[0] ?? null)} aria-label="Choose a CSV or Excel file" />
        <p className="hint">CSV or XLSX, up to 8 MB. Columns: <b>name, phone, language, opt_in, consent_source, consent_at</b>. Optional: <b>member_id, plan_name, plan_amount, paid_amount, pending_amount, purchase_date, membership_expires, birth_date</b></p></div>
      <p className="hint">Contacts without a recorded opt-in and source are left out. A phone number alone is not consent. Phone numbers are cleaned automatically; 10-digit Indian numbers get +91.</p>
      <Err msg={err} />
      <button className="btn" disabled={!file || busy} onClick={run}>{busy ? "Importing…" : "Import file"}</button>
    </> : <>
      <div className="stats" style={{ gridTemplateColumns: "repeat(5,1fr)" }}>
        {([["Rows", res.rows], ["Imported", res.inserted], ["Duplicates", res.duplicates], ["Invalid", res.invalid], ["No consent", res.no_consent]] as const).map(([l, v]) => <div key={l} className="card stat" style={{ padding: 10 }}><small>{l}</small><b style={{ fontSize: 22, lineHeight: "28px" }}>{v}</b></div>)}
      </div>
      {(res.details_updated ?? 0) > 0 && <p className="hint">Gym ID and package details were added to {fmt(res.details_updated!)} contacts already in your list. Their consent was not changed.</p>}
      {(res.details_errors ?? 0) > 0 && <p className="hint" style={{ color: "var(--bad, #e5484d)" }}>{fmt(res.details_errors!)} contacts could not be updated. Import the file again to retry.</p>}
      {[...res.no_consent_rows, ...res.invalid_rows].length > 0 && <div className="card tablewrap"><table style={{ minWidth: 0 }}><thead><tr><th>Row</th><th>Problem</th></tr></thead><tbody>
        {res.no_consent_rows.map(r => <tr key={"n" + r.row}><td>{r.row}</td><td><Chip s="noconsent" /> <span className="cell-sub">{r.reason}</span></td></tr>)}
        {res.invalid_rows.map(r => <tr key={"i" + r.row}><td>{r.row}</td><td><Chip s="failed" /> <span className="cell-sub">{r.reason}</span></td></tr>)}</tbody></table></div>}
      <div className="row"><button className="btn" onClick={() => setRes(null)}>Import another file</button>{onClose && <button className="btn sec" onClick={onClose}>Done</button>}</div>
    </>;
}

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  return <div className="modalback" onClick={onClose}><div className="card modal" onClick={e => e.stopPropagation()} role="dialog" aria-label="Import contacts">
    <div className="row" style={{ justifyContent: "space-between" }}><h2>Import contacts</h2><button className="iconbtn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
    <ImportPanel onDone={onDone} onClose={onClose} />
  </div></div>;
}

function AddModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [language, setLanguage] = useState<"en" | "kn">("en");
  const [gymId, setGymId] = useState(""); const [plan, setPlan] = useState(""); const [source, setSource] = useState(""); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const run = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try { await api.addContact({ name, phone, language, consent_source: source, ...(gymId.trim() ? { gym_member_id: gymId.trim() } : {}), ...(plan.trim() ? { plan_name: plan.trim() } : {}) }); onDone(); } catch (x: any) { setErr(x.message); } setBusy(false); };
  return <div className="modalback" onClick={onClose}><form className="card modal" onClick={e => e.stopPropagation()} onSubmit={run} role="dialog" aria-label="Add contact">
    <div className="row" style={{ justifyContent: "space-between" }}><h2>Add contact</h2><button type="button" className="iconbtn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
    <label className="field"><span>Name</span><input className="input" value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
    <div className="grid2"><label className="field"><span>WhatsApp number</span><input className="input phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" required /><span className="hint">10-digit Indian numbers get +91 automatically.</span></label>
      <label className="field"><span>Message language</span><select className="input" value={language} onChange={e => setLanguage(e.target.value as "en" | "kn")}><option value="en">English</option><option value="kn">Kannada</option></select></label></div>
    <div className="grid2"><label className="field"><span>Gym ID (optional)</span><input className="input phone" value={gymId} onChange={e => setGymId(e.target.value)} placeholder="e.g. 790" maxLength={40} /></label>
      <label className="field"><span>Package (optional)</span><input className="input" value={plan} onChange={e => setPlan(e.target.value)} placeholder="e.g. 3 months" maxLength={120} /></label></div>
    <label className="field"><span>How did they give consent?</span><input className="input" value={source} onChange={e => setSource(e.target.value)} placeholder="e.g. Gym admission form, 31 Dec 2026" minLength={3} required /></label>
    <label className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} style={{ marginTop: 4, width: 18, height: 18 }} /><span>This person agreed to receive WhatsApp messages from Gold Fitness Kengeri.</span></label>
    <Err msg={err} />
    <button className="btn" disabled={!ok || busy || !phone.trim() || source.trim().length < 3} style={{ justifyContent: "center" }}>{busy ? "Saving…" : "Add contact"}</button>
  </form></div>;
}

function DeleteModal({ ids, count, onClose, onDone }: { ids: string[]; count: number; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const run = async () => { setBusy(true); setErr(""); try { await api.deleteContacts(ids); onDone(); } catch (x: any) { setErr(x.message); } setBusy(false); };
  return <div className="modalback" onClick={() => !busy && onClose()}><div className="card modal" onClick={e => e.stopPropagation()} role="dialog" aria-label="Delete contacts">
    <h2>Delete {count} contact{count === 1 ? "" : "s"}?</h2>
    <p>This cannot be undone. They will also disappear from the recipient lists and counts of past campaigns. Anyone who replied STOP stays blocked, so they can't be added back by mistake.</p>
    <Err msg={err} />
    <div className="row"><button className="btn bad" disabled={busy} onClick={run}>{busy ? "Deleting…" : "Yes, delete"}</button><button className="btn sec" disabled={busy} onClick={onClose}>Keep them</button></div></div></div>;
}

const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
function EditModal({ contact: c, onClose, onDone }: { contact: Contact; onClose: () => void; onDone: (c: Contact) => void }) {
  const [name, setName] = useState(c.display_name ?? ""); const [language, setLanguage] = useState<"en" | "kn">(c.language);
  const [gymId, setGymId] = useState(c.gym_member_id ?? ""); const [plan, setPlan] = useState(c.plan_name ?? "");
  const [planAmt, setPlanAmt] = useState(c.plan_amount != null ? String(c.plan_amount) : ""); const [paidAmt, setPaidAmt] = useState(c.paid_amount != null ? String(c.paid_amount) : ""); const [pendAmt, setPendAmt] = useState(c.pending_amount != null ? String(c.pending_amount) : "");
  const [buy, setBuy] = useState(c.purchase_date ?? ""); const [exp, setExp] = useState(c.membership_expires_on ?? ""); const [bday, setBday] = useState(c.birth_date ?? "");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [askOut, setAskOut] = useState(false);
  const amtBad = [planAmt, paidAmt, pendAmt].some(v => v.trim() !== "" && !(Number(v) >= 0));
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try {
    onDone(await api.updateContact({ id: c.id, display_name: name.trim(), language, gym_member_id: gymId.trim() || null, plan_name: plan.trim() || null, plan_amount: numOrNull(planAmt), paid_amount: numOrNull(paidAmt), pending_amount: numOrNull(pendAmt), purchase_date: buy || null, membership_expires_on: exp || null, birth_date: bday || null }));
  } catch (x: any) { setErr(x.message); } setBusy(false); };
  const optOut = async () => { setBusy(true); setErr(""); try { onDone(await api.updateContact({ id: c.id, opt_out: true })); } catch (x: any) { setErr(x.message); } setBusy(false); };
  const out = consentKey(c) === "optedout";
  return <div className="modalback" onClick={() => !busy && onClose()}><form className="card modal" onClick={e => e.stopPropagation()} onSubmit={save} role="dialog" aria-label="Edit contact">
    <div className="row" style={{ justifyContent: "space-between" }}><h2>Edit contact</h2><button type="button" className="iconbtn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
    <div className="cell-sub">WhatsApp number <b className="phone">{c.phone_e164}</b> (to change a number, delete the contact and add it again)</div>
    <label className="field"><span>Name</span><input className="input" value={name} onChange={e => setName(e.target.value)} maxLength={120} autoFocus /></label>
    <div className="grid2"><label className="field"><span>Message language</span><select className="input" value={language} onChange={e => setLanguage(e.target.value as "en" | "kn")}><option value="en">English</option><option value="kn">Kannada</option></select></label>
      <label className="field"><span>Gym ID</span><input className="input phone" value={gymId} onChange={e => setGymId(e.target.value)} maxLength={40} /></label></div>
    <label className="field"><span>Package</span><input className="input" value={plan} onChange={e => setPlan(e.target.value)} maxLength={120} /></label>
    <div className="grid2"><label className="field"><span>Package price (₹)</span><input className="input" inputMode="decimal" value={planAmt} onChange={e => setPlanAmt(e.target.value)} /></label>
      <label className="field"><span>Paid (₹)</span><input className="input" inputMode="decimal" value={paidAmt} onChange={e => setPaidAmt(e.target.value)} /></label></div>
    <div className="grid2"><label className="field"><span>Pending (₹)</span><input className="input" inputMode="decimal" value={pendAmt} onChange={e => setPendAmt(e.target.value)} /></label>
      <label className="field"><span>Joined / purchased on</span><input className="input" type="date" value={buy} onChange={e => setBuy(e.target.value)} /></label></div>
    <div className="grid2"><label className="field"><span>Membership ends on</span><input className="input" type="date" value={exp} onChange={e => setExp(e.target.value)} /></label>
      <label className="field"><span>Birthday</span><input className="input" type="date" value={bday} onChange={e => setBday(e.target.value)} /></label></div>
    <div className="cell-sub">Consent: <Chip s={consentKey(c)} /> {c.consent_source ?? "No source recorded"}. Consent can't be switched back on here. Opted-out numbers stay blocked.</div>
    <Err msg={err} />
    <div className="row"><button className="btn" disabled={busy || amtBad}>{busy ? "Saving…" : "Save changes"}</button><button type="button" className="btn sec" disabled={busy} onClick={onClose}>Cancel</button></div>
    {!out && (askOut
      ? <div className="row"><span className="hint">Stop all WhatsApp messages to this person?</span><button type="button" className="btn bad" disabled={busy} onClick={optOut}>Yes, mark opted out</button><button type="button" className="btn sec" disabled={busy} onClick={() => setAskOut(false)}>No</button></div>
      : <button type="button" className="btn sec" disabled={busy} onClick={() => setAskOut(true)}>Mark as opted out…</button>)}
  </form></div>;
}
