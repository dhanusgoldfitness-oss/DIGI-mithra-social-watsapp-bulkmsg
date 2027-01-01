import { useEffect, useMemo, useState } from "react";
import { Check, CheckCheck, Image as ImageIcon, Plus, Trash2, X } from "lucide-react";
import { api, type Contact, type Label, type NewCampaign, type ParamSpec, type TemplateInfo } from "./api";
import { Chip, Err, fmt } from "./ui";
import { consentKey } from "./Contacts";
import SenderPicker, { LimitNotice } from "./Sender";

export default function Composer({ onDone, initialName = "", initialIds = [] }: { onDone: () => void; initialName?: string; initialIds?: string[] }) {
  const [name, setName] = useState(initialName); const [tpl, setTpl] = useState(""); const [langCode, setLangCode] = useState("en_US"); const [category, setCategory] = useState<"MARKETING" | "UTILITY">("MARKETING");
  const [body, setBody] = useState(""); const [params, setParams] = useState<ParamSpec[]>([]);
  const [mediaUrl, setMediaUrl] = useState(""); const [mediaType, setMediaType] = useState("image"); const [when, setWhen] = useState(""); const [sender, setSender] = useState("");
  const [tpls, setTpls] = useState<TemplateInfo[]>([]); const [tplErr, setTplErr] = useState(""); const [picked, setPicked] = useState<TemplateInfo | null>(null);
  useEffect(() => { api.templates().then(setTpls).catch(e => setTplErr(e.message)); }, []);
  const pick = (key: string) => {
    const t = tpls.find(x => `${x.name}|${x.language}` === key); if (!t) { setPicked(null); return; }
    setPicked(t); setTpl(t.name); setLangCode(t.language); setCategory(t.category === "UTILITY" ? "UTILITY" : "MARKETING"); setBody(t.body);
    setParams(Array.from({ length: t.body_params }, (_, i) => (i === 0 ? { source: "contact_name", fallback: "there" } : { source: "static", value: "" }) as ParamSpec));
    setMediaType(t.header_format === "VIDEO" ? "video" : t.header_format === "DOCUMENT" ? "document" : "image"); if (!["IMAGE", "VIDEO", "DOCUMENT"].includes(t.header_format)) setMediaUrl("");
  };
  const needsMedia = !!picked && ["IMAGE", "VIDEO", "DOCUMENT"].includes(picked.header_format);
  const [contacts, setContacts] = useState<Contact[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(0);
  const [sel, setSel] = useState<Set<string>>(new Set(initialIds)); const [labelOpts, setLabelOpts] = useState<Label[]>([]); const [fromBusy, setFromBusy] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false); const [createdId, setCreatedId] = useState<string | null>(null);
  const loadContacts = async (p: number) => { try { const r = await api.contacts(p, 100); setContacts(v => (p === 0 ? r.data : [...v, ...r.data])); setTotal(r.total); setPage(p); } catch (e: any) { setErr(e.message); } };
  useEffect(() => { loadContacts(0); api.labels().then(r => setLabelOpts(r.data)).catch(() => {}); }, []);
  const chooseSource = (v: string) => { if (!v) return; setFromBusy(true); setErr(""); const o = v === "lang:en" ? { language: "en" as const } : v === "lang:kn" ? { language: "kn" as const } : { labels: [v] }; api.segment(o).then(r => setSel(new Set(r.data.map(c => c.id)))).catch(e => setErr(e.message)).finally(() => setFromBusy(false)); };
  const eligible = useMemo(() => contacts.filter(c => consentKey(c) === "eligible"), [contacts]);
  const toggle = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const preview = useMemo(() => body.replace(/\{\{(\d+)\}\}/g, (_, n) => { const p = params[Number(n) - 1]; return p ? (p.source === "static" ? p.value : "Ravi") : `{{${n}}}`; }), [body, params]);
  const langKn = langCode.startsWith("kn");
  const valid = name.trim().length >= 3 && tpl.trim() && sel.size > 0 && params.every(p => (p.source === "static" ? p.value.trim() : true)) && (!mediaUrl || /^https:\/\//.test(mediaUrl)) && (!needsMedia || !!mediaUrl) && (!picked || params.length === picked.body_params);
  const updateParam = (i: number, p: ParamSpec) => setParams(v => v.map((x, j) => (j === i ? p : x)));
  const submit = async () => {
    setBusy(true); setErr("");
    try {
      let id = createdId;
      if (!id) {
        const payload: NewCampaign = { name: name.trim(), template_name: tpl.trim(), template_language_code: langCode, language: langKn ? "kn" : "en", category, template_params: params, ...(sender ? { sender_phone_number_id: sender } : {}), ...(mediaUrl ? { media_url: mediaUrl, media_type: mediaType } : {}), ...(when ? { scheduled_at: new Date(when).toISOString() } : {}) };
        id = (await api.createCampaign(payload)).id; setCreatedId(id);
      }
      await api.prepare(id, [...sel]); onDone();
    } catch (e: any) { setErr(e.message); setConfirm(false); }
    setBusy(false);
  };
  return <>
    <div className="head"><div><h1>New campaign</h1><p className="sub">Pick an approved template, fill its parameters, then choose exactly who receives it</p></div></div>
    <div className="cols">
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 style={{ fontSize: 17 }}>1. Template</h2>
          <label className="field"><span>Approved template</span>
            <select className="input" value={picked ? `${picked.name}|${picked.language}` : ""} onChange={e => pick(e.target.value)}>
              <option value="">{tplErr ? "Could not load templates, type the name below" : tpls.length ? "Choose an approved template…" : "Loading templates…"}</option>
              {tpls.map(t => <option key={t.name + t.language} value={`${t.name}|${t.language}`} disabled={!!t.unsupported}>{t.name} · {t.language} · {t.category === "MARKETING" ? "Marketing" : "Utility"}{t.unsupported ? " (not supported)" : ""}</option>)}
            </select>
            {tplErr && <span className="hint">{tplErr}</span>}
            {picked && <span className="hint">{picked.body_params} variable{picked.body_params === 1 ? "" : "s"} · header: {picked.header_format.toLowerCase()}{picked.buttons.length ? ` · buttons: ${picked.buttons.join(", ")}` : ""}</span>}</label>
          <label className="field"><span>Campaign name</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. January membership offer" /></label>
          <div className="grid2">
            <label className="field"><span>Approved template name</span><input className="input phone" value={tpl} onChange={e => setTpl(e.target.value)} placeholder="hello_world" /></label>
            <label className="field"><span>Template language code</span><input className="input phone" list="langs" value={langCode} onChange={e => setLangCode(e.target.value)} /><datalist id="langs"><option value="en_US" /><option value="en" /><option value="kn" /></datalist><span className="hint">Must match the approved template exactly (hello_world is en_US).</span></label>
          </div>
          <div className="grid2">
            <SenderPicker value={sender} onChange={setSender} />
            <label className="field"><span>Category (as approved by Meta)</span><select className="input" value={category} onChange={e => setCategory(e.target.value as "MARKETING" | "UTILITY")}><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option></select></label>
            <label className="field"><span>Schedule (optional, your local time)</span><input className="input" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} /></label>
          </div>
          <label className="field"><span>Template text, for preview only</span><textarea className="input" value={body} onChange={e => setBody(e.target.value)} placeholder="Hi {{1}}, start 2027 strong at Gold Fitness Kengeri. Save {{2}} this week." /></label>
        </div>
        <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ fontSize: 17 }}>2. Parameters</h2><button className="btn sec" onClick={() => setParams(v => [...v, { source: "contact_name", fallback: "there" }])}><Plus size={16} />Add {`{{${params.length + 1}}}`}</button></div>
          {!params.length && <p className="hint">No parameters. Add one for each {"{{1}}"}, {"{{2}}"} in the template. Empty values are never sent.</p>}
          {params.map((p, i) => <div className="paramrow" key={i}>
            <b className="phone">{`{{${i + 1}}}`}</b>
            <select className="input" value={p.source} aria-label={`Source for parameter ${i + 1}`} onChange={e => updateParam(i, e.target.value === "static" ? { source: "static", value: "" } : { source: "contact_name", fallback: "there" })}><option value="contact_name">Contact name</option><option value="static">Fixed text</option></select>
            {p.source === "static" ? <input className="input" value={p.value} placeholder="e.g. 20% off" onChange={e => updateParam(i, { source: "static", value: e.target.value })} aria-label="Fixed text" /> : <input className="input" value={p.fallback ?? ""} placeholder="Fallback, e.g. there" onChange={e => updateParam(i, { source: "contact_name", fallback: e.target.value })} aria-label="Fallback if name is missing" />}
            <button className="iconbtn" onClick={() => setParams(v => v.filter((_, j) => j !== i))} aria-label={`Remove parameter ${i + 1}`}><Trash2 size={18} /></button></div>)}
          <details open={needsMedia}><summary className="hint" style={{ cursor: "pointer" }}>{needsMedia ? "Header media is required by this template" : "Header image or video (only if the template has one)"}</summary>
            <div className="grid2" style={{ marginTop: 10 }}><label className="field"><span>Public https link</span><input className="input" value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} placeholder="https://…/offer.jpg" /></label>
              <label className="field"><span>Type</span><select className="input" value={mediaType} onChange={e => setMediaType(e.target.value)}><option value="image">Image</option><option value="video">Video</option><option value="document">Document</option></select></label></div></details>
        </div>
        <div className="card">
          <div className="pad row" style={{ justifyContent: "space-between" }}><h2 style={{ fontSize: 17 }}>3. Recipients</h2><div className="row"><span className="hint">{fmt(eligible.length)} eligible loaded</span>
            <select className="input" style={{ width: 190 }} disabled={fromBusy} value="" onChange={e => chooseSource(e.target.value)} aria-label="Pick recipients from a group, tag or language"><option value="">Pick from…</option><option value="lang:en">All English contacts</option><option value="lang:kn">All Kannada contacts</option>{labelOpts.map(l => <option key={l.id} value={l.id}>{l.kind === "group" ? "Group" : "Tag"}: {l.name} ({l.count})</option>)}</select><button className="btn sec" onClick={() => setSel(new Set(eligible.map(c => c.id)))}>Select all eligible</button><button className="btn sec" onClick={() => setSel(new Set())}>Clear</button></div></div>
          <div className="tablewrap"><table><thead><tr><th style={{ width: 44 }}></th><th>Name</th><th>Phone</th><th>Consent</th></tr></thead><tbody>
            {contacts.map(c => { const k = consentKey(c); const ok = k === "eligible"; return <tr key={c.id} style={{ opacity: ok ? 1 : .6 }}><td><input type="checkbox" disabled={!ok} checked={sel.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.display_name}`} /></td><td><b>{c.display_name}</b></td><td className="phone">{c.phone_e164}</td><td><Chip s={k} /><div className="cell-sub">{c.consent_source}</div></td></tr>; })}</tbody></table></div>
          {contacts.length < total && <div className="pad"><button className="btn sec" onClick={() => loadContacts(page + 1)}>Load more ({fmt(total - contacts.length)} left)</button></div>}
        </div>
      </div>
      <aside style={{ position: "sticky", top: 76 }}><div className="phone-preview" aria-label="Message preview">
        <div className="bubble">{mediaUrl && <div className="media"><ImageIcon size={28} /></div>}{preview || <span className="hint">Your message preview appears here</span>}<div className="meta">now <CheckCheck size={15} color="#53bdeb" /></div></div>
        <span className="hint" style={{ textAlign: "center", marginTop: "auto" }}>Preview uses the name “Ravi” for contact-name parameters</span></div></aside>
    </div>
    <Err msg={err} />
    <LimitNotice sender={sender} count={sel.size} />
    <div className="confirmbar"><div><b>{fmt(sel.size)} selected</b><div className="hint">{fmt(contacts.length - eligible.length)} loaded contacts excluded (opted out or no consent)</div></div>
      <div className="row">{createdId && <span className="hint">Draft saved; prepare was not completed</span>}<button className="btn" disabled={!valid || busy} onClick={() => setConfirm(true)}><Check size={18} />Prepare campaign</button></div></div>
    {confirm && <div className="modalback" onClick={() => !busy && setConfirm(false)}><div className="card modal" role="dialog" aria-label="Confirm campaign" onClick={e => e.stopPropagation()}>
      <div className="row" style={{ justifyContent: "space-between" }}><h2>Send to {fmt(sel.size)} contacts?</h2><button className="iconbtn" onClick={() => setConfirm(false)} aria-label="Close"><X size={20} /></button></div>
      <p>Template <b className="phone">{tpl}</b> ({langCode}) will be sent {when ? `on ${new Date(when).toLocaleString("en-IN")}` : "right away"}. Messages already sent cannot be recalled. You can pause the campaign while it runs.</p>
      <LimitNotice sender={sender} count={sel.size} />
      <Err msg={err} />
      <div className="row"><button className="btn" disabled={busy} onClick={submit}>{busy ? "Preparing…" : "Yes, prepare and queue"}</button><button className="btn sec" disabled={busy} onClick={() => setConfirm(false)}>Go back</button></div></div></div>}
  </>;
}
