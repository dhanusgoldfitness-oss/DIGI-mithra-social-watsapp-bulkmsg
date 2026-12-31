import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Send, Trash2, UserPlus, X } from "lucide-react";
import { api, type Contact, type Label } from "./api";
import { consentKey } from "./Contacts";
import { Chip, Err, fmt } from "./ui";

const Head = ({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) =>
  <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="sub">{sub}</p></div></div>;

const COPY = {
  group: { title: "Contact groups", eyebrow: "CONTACTS", sub: "Put contacts into groups such as a batch or a branch, then send a campaign to a whole group.", noun: "group", ph: "e.g. Morning batch" },
  tag: { title: "Tags & segments", eyebrow: "CONTACTS", sub: "Tag contacts (active member, renewal due), then build a segment from language and tags.", noun: "tag", ph: "e.g. Renewal due" },
} as const;

/** Groups and tags share one screen; kind picks the wording. onSend opens Create campaign with these contacts chosen. */
export function LabelsPage({ kind, onSend }: { kind: "group" | "tag"; onSend: (ids: string[], name: string) => void }) {
  const c = COPY[kind];
  const [labels, setLabels] = useState<Label[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const [name, setName] = useState(""); const [sel, setSel] = useState(""); const [members, setMembers] = useState<Contact[]>([]); const [mBusy, setMBusy] = useState(false);
  const [adding, setAdding] = useState(false); const [pool, setPool] = useState<Contact[]>([]); const [q, setQ] = useState(""); const [pick, setPick] = useState<Set<string>>(new Set());
  const [segEn, setSegEn] = useState(true); const [segKn, setSegKn] = useState(true); const [segTags, setSegTags] = useState<string[]>([]); const [segRows, setSegRows] = useState<Contact[]>([]); const [segBusy, setSegBusy] = useState(false);

  const mine = useMemo(() => labels.filter(l => l.kind === kind), [labels, kind]);
  const cur = mine.find(l => l.id === sel) ?? mine[0];
  const load = () => { setBusy(true); api.labels().then(r => setLabels(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  const loadMembers = (id: string) => { setMBusy(true); api.segment({ labels: [id], all: true }).then(r => setMembers(r.data)).catch(e => setErr(e.message)).finally(() => setMBusy(false)); };
  useEffect(() => { if (cur) loadMembers(cur.id); else setMembers([]); }, [cur?.id]);
  useEffect(() => { if (kind !== "tag") return; setSegBusy(true); api.segment({ labels: segTags }).then(r => setSegRows(r.data)).catch(e => setErr(e.message)).finally(() => setSegBusy(false)); }, [kind, segTags.join(",")]);

  const create = () => { setErr(""); api.createLabel(name.trim(), kind).then(l => { setName(""); setSel(l.id); load(); }).catch(e => setErr(e.message)); };
  const remove = () => { if (!cur || !confirm(`Delete the ${c.noun} “${cur.name}”? The contacts stay; only the ${c.noun} is removed.`)) return; api.deleteLabel(cur.id).then(() => { setSel(""); load(); }).catch(e => setErr(e.message)); };
  const change = (ids: string[], action: "add" | "remove") => { if (!cur || !ids.length) return; api.labelMembers(cur.id, ids, action).then(() => { setPick(new Set()); loadMembers(cur.id); load(); }).catch(e => setErr(e.message)); };
  const openAdd = () => { setAdding(true); setQ(""); setPick(new Set()); api.segment({ all: true }).then(r => setPool(r.data)).catch(e => setErr(e.message)); };
  const inLabel = useMemo(() => new Set(members.map(m => m.id)), [members]);
  const candidates = useMemo(() => pool.filter(p => !inLabel.has(p.id) && (p.display_name + p.phone_e164).toLowerCase().includes(q.toLowerCase())).slice(0, 100), [pool, inLabel, q]);
  const eligible = members.filter(m => consentKey(m) === "eligible");
  const tags = labels.filter(l => l.kind === "tag");
  const segBothIds = segRows.filter(r => (r.language === "en" && segEn) || (r.language === "kn" && segKn)).map(r => r.id);
  const segEnRows = segRows.filter(r => r.language === "en"); const segKnRows = segRows.filter(r => r.language === "kn");

  return <><Head eyebrow={c.eyebrow} title={c.title} sub={c.sub} /><Err msg={err} />
    {kind === "tag" && <div className="card pad" style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 style={{ fontSize: 17 }}>Segment builder</h2>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <button className={"btn " + (segEn ? "" : "sec")} aria-pressed={segEn} onClick={() => setSegEn(v => !v)}>English</button><button className={"btn " + (segKn ? "" : "sec")} aria-pressed={segKn} onClick={() => setSegKn(v => !v)}>ಕನ್ನಡ Kannada</button>
        {tags.map(t => <button key={t.id} className={"btn " + (segTags.includes(t.id) ? "" : "sec")} onClick={() => setSegTags(v => v.includes(t.id) ? v.filter(x => x !== t.id) : [...v, t.id])}>{t.name}</button>)}
        {!tags.length && <span className="cell-sub">Create a tag below to filter by it.</span>}
      </div>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}><span><b>{segBusy ? "…" : fmt((segEn ? segEnRows.length : 0) + (segKn ? segKnRows.length : 0))}</b> opted-in contacts match{segTags.length > 1 ? " (any of the chosen tags)" : ""}{!segBusy && <span className="cell-sub"> · English {fmt(segEnRows.length)} · Kannada {fmt(segKnRows.length)}</span>}</span>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="btn" disabled={!segBothIds.length} onClick={() => onSend(segBothIds, "Bilingual segment")}><Send size={16} />English + Kannada in one message ({fmt(segBothIds.length)})</button>
          <button className="btn sec" disabled={!segEn || !segEnRows.length} onClick={() => onSend(segEnRows.map(r => r.id), "English segment")}><Send size={16} />English campaign ({fmt(segEnRows.length)})</button>
          <button className="btn sec" disabled={!segKn || !segKnRows.length} onClick={() => onSend(segKnRows.map(r => r.id), "Kannada segment")}><Send size={16} />Kannada campaign ({fmt(segKnRows.length)})</button></div></div>
      <span className="cell-sub">"English + Kannada in one message" uses the bilingual template (gfk_new_year_offer_bilingual) once Meta approves it. The two single-language buttons use the English or Kannada template.</span>
    </div>}
    <div className="split">
      <div className="card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="row"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder={c.ph} maxLength={60} aria-label={`New ${c.noun} name`} onKeyDown={e => { if (e.key === "Enter" && name.trim()) create(); }} /><button className="iconbtn" disabled={!name.trim()} onClick={create} aria-label={`Add ${c.noun}`}><Plus size={18} /></button></div>
        {mine.map(l => <button key={l.id} className={"nav-item" + (l.id === cur?.id ? " active" : "")} style={{ width: "100%", justifyContent: "space-between" }} onClick={() => setSel(l.id)}><b>{l.name}</b><span className="cell-sub">{fmt(l.count)}</span></button>)}
        {!mine.length && !busy && <span className="cell-sub" style={{ padding: 8 }}>No {c.noun}s yet. Type a name above and press Enter.</span>}
      </div>
      {cur ? <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div><b style={{ fontSize: 18 }}>{cur.name}</b><div className="cell-sub">{fmt(members.length)} contacts · {fmt(eligible.length)} can be messaged now</div></div>
          <div className="row" style={{ gap: 8 }}><button className="btn sec" onClick={openAdd}><UserPlus size={16} />Add contacts</button>
            <button className="btn" disabled={!eligible.length} onClick={() => onSend(eligible.map(m => m.id), cur.name)}><Send size={16} />Create campaign</button>
            <button className="iconbtn" onClick={() => loadMembers(cur.id)} aria-label="Refresh"><RefreshCw size={18} /></button><button className="iconbtn" onClick={remove} aria-label={`Delete ${c.noun}`}><Trash2 size={18} /></button></div></div>
        <div className="tablewrap"><table><thead><tr><th>Contact</th><th>Language</th><th>Consent</th><th></th></tr></thead><tbody>
          {members.map(m => <tr key={m.id}><td><b>{m.display_name || "—"}</b><div className="cell-sub phone">{m.phone_e164}</div></td><td>{m.language === "kn" ? "Kannada" : "English"}</td><td><Chip s={consentKey(m)} /></td><td><button className="btn sec" onClick={() => change([m.id], "remove")}>Remove</button></td></tr>)}
          {!members.length && !mBusy && <tr><td colSpan={4} className="cell-sub" style={{ textAlign: "center", padding: 24 }}>No contacts in this {c.noun} yet. Use Add contacts.</td></tr>}</tbody></table></div>
        <p className="cell-sub">Campaigns only reach contacts with recorded opt-in. Opted-out or no-consent members stay listed but are skipped.</p>
      </div> : <div className="card pad cell-sub" style={{ textAlign: "center" }}>Create your first {c.noun} on the left.</div>}
    </div>
    {adding && cur && <div className="modalback" role="dialog" aria-modal="true" aria-label="Add contacts"><div className="modal" style={{ maxWidth: 560 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><h2>Add to “{cur.name}”</h2><button className="iconbtn" onClick={() => setAdding(false)} aria-label="Close"><X size={18} /></button></div>
      <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name or number" aria-label="Search contacts" style={{ margin: "12px 0" }} />
      <div className="tablewrap" style={{ maxHeight: 340, overflow: "auto" }}><table><tbody>
        {candidates.map(p => <tr key={p.id}><td style={{ width: 36 }}><input type="checkbox" checked={pick.has(p.id)} onChange={() => setPick(v => { const n = new Set(v); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n; })} aria-label={`Select ${p.display_name || p.phone_e164}`} /></td><td><b>{p.display_name || "—"}</b><div className="cell-sub phone">{p.phone_e164}</div></td></tr>)}
        {!candidates.length && <tr><td className="cell-sub" style={{ padding: 20, textAlign: "center" }}>No other contacts to add.</td></tr>}</tbody></table></div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 12, gap: 8 }}><button className="btn sec" onClick={() => setAdding(false)}>Cancel</button><button className="btn" disabled={!pick.size} onClick={() => { change([...pick], "add"); setAdding(false); }}>Add {pick.size || ""} selected</button></div>
    </div></div>}</>;
}
