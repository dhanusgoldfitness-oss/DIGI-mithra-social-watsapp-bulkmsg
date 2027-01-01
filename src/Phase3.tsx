import { useEffect, useMemo, useState } from "react";
import { Copy, Eye, Plus, Send, Trash2 } from "lucide-react";
import { api, type DateContact, type ParamSpec, type Rule, type TemplateInfo } from "./api";
import { consentKey } from "./Contacts";
import { Chip, Err, fmt } from "./ui";
import SenderPicker from "./Sender";

const Head = ({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) =>
  <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="sub">{sub}</p></div></div>;
const todayStr = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
const daysTo = (to: string, from = todayStr()) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
/** Days until the next birthday (0 = today). */
function nextBirthday(birth: string, from = todayStr()) {
  const [, m, d] = birth.split("-").map(Number); const y = Number(from.slice(0, 4));
  for (const yy of [y, y + 1]) { const dd = m === 2 && d === 29 && !(yy % 4 === 0 && (yy % 100 !== 0 || yy % 400 === 0)) ? 28 : d; const t = `${yy}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`; if (t >= from) return daysTo(t, from); }
  return 999;
}
const whenText = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n < 0 ? `${-n} days ago` : `in ${n} days`);

/* ---------- Birthday campaigns / Membership renewals ---------- */
export function DatesPage({ kind, onSend }: { kind: "birthday" | "renewal"; onSend: (ids: string[], name: string) => void }) {
  const bd = kind === "birthday";
  const [rows, setRows] = useState<DateContact[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const [view, setView] = useState(bd ? "today" : "week"); const [q, setQ] = useState("");
  useEffect(() => { api.dates().then(r => setRows(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)); }, []);
  const dateOf = (r: DateContact) => (bd ? r.birth_date : r.membership_expires_on);
  const when = (r: DateContact) => { const d = dateOf(r); return d ? (bd ? nextBirthday(d) : daysTo(d)) : null; };
  const save = (r: DateContact, v: string) => { const patch = bd ? { birth_date: v || null } : { membership_expires_on: v || null }; setErr("");
    api.saveDates(r.id, patch).then(() => setRows(x => x.map(y => (y.id === r.id ? { ...y, ...patch } : y)))).catch(e => setErr(e.message)); };
  const views: [string, string][] = bd ? [["today", "Today"], ["week", "Next 7 days"], ["month", "Next 30 days"], ["all", "All with a date"], ["none", "No date yet"]] : [["expired", "Expired"], ["week", "Next 7 days"], ["month", "Next 30 days"], ["all", "All with a date"], ["none", "No date yet"]];
  const shown = useMemo(() => rows.filter(r => (r.display_name + r.phone_e164).toLowerCase().includes(q.toLowerCase())).filter(r => { const n = when(r);
    switch (view) { case "none": return n === null; case "all": return n !== null; case "today": return n === 0; case "expired": return n !== null && n < 0; case "week": return n !== null && n >= 0 && n <= 7; case "month": return n !== null && n >= 0 && n <= 30; default: return true; } })
    .sort((a, b) => (when(a) ?? 9999) - (when(b) ?? 9999)), [rows, view, q]);
  const eligible = shown.filter(r => consentKey(r as never) === "eligible" && dateOf(r));
  return <><Head eyebrow="CAMPAIGNS" title={bd ? "Birthday campaigns" : "Membership renewals"} sub={bd ? "See whose birthday is coming up, then send greetings with an approved template. Sending is always your click." : "See memberships that are expiring or expired, then send renewal reminders. Sending is always your click."} /><Err msg={err} />
    <div className="row" style={{ flexWrap: "wrap", gap: 8, marginBottom: 12, justifyContent: "space-between" }}>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>{views.map(([k, l]) => <button key={k} className={"btn " + (view === k ? "" : "sec")} onClick={() => setView(k)}>{l}</button>)}</div>
      <div className="row" style={{ gap: 8 }}><input className="input" style={{ width: 200 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} aria-label="Search contacts" />
        <button className="btn" disabled={!eligible.length} onClick={() => onSend(eligible.map(r => r.id), bd ? "Birthday greetings" : "Membership renewal reminder")}><Send size={16} />Create campaign ({fmt(eligible.length)})</button></div></div>
    <div className="card tablewrap"><table><thead><tr><th>Contact</th><th>{bd ? "Birth date" : "Membership ends"}</th><th>When</th><th>Consent</th></tr></thead><tbody>
      {shown.map(r => { const n = when(r); return <tr key={r.id}><td><b>{r.display_name || "—"}</b><div className="cell-sub phone">{r.phone_e164} · {r.language === "kn" ? "Kannada" : "English"}</div></td>
        <td><input className="input" type="date" style={{ width: 160 }} defaultValue={dateOf(r) ?? ""} onBlur={e => { if (e.target.value !== (dateOf(r) ?? "")) save(r, e.target.value); }} aria-label={`${bd ? "Birth date" : "Membership end"} for ${r.display_name || r.phone_e164}`} /></td>
        <td>{n === null ? <span className="cell-sub">—</span> : <b style={!bd && n < 0 ? { color: "var(--bad)" } : undefined}>{whenText(n)}</b>}</td><td><Chip s={consentKey(r as never)} /></td></tr>; })}
      {!shown.length && !busy && <tr><td colSpan={4} className="cell-sub" style={{ textAlign: "center", padding: 28 }}>{view === "none" ? "Every contact has a date." : "Nobody in this view. Set dates here, or import a file with a " + (bd ? "birth_date" : "membership_expires") + " column."}</td></tr>}</tbody></table></div>
    <p className="cell-sub" style={{ marginTop: 12 }}>Dates save when you leave the box. Only opted-in contacts are counted in “Create campaign”; you still pick the template and confirm before anything is sent.{bd ? " Birth year is not used, only day and month." : ""}</p></>;
}

/* ---------- Automation rules ---------- */
export function AutomationPage() {
  const [engine, setEngine] = useState(false); const [dry, setDry] = useState(true); const [rules, setRules] = useState<Rule[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(true);
  const [tpls, setTpls] = useState<TemplateInfo[]>([]); const [open, setOpen] = useState(false);
  const [name, setName] = useState(""); const [kind, setKind] = useState<"birthday" | "renewal">("birthday"); const [pick, setPick] = useState(""); const [audience, setAudience] = useState<"language" | "all">("language"); const [days, setDays] = useState(7); const [sender, setSender] = useState(""); const [params, setParams] = useState<ParamSpec[]>([]);
  const [prev, setPrev] = useState<Record<string, string>>({});
  const load = () => { setBusy(true); api.automation().then(r => { setEngine(r.engine_on); setDry(r.dry_run); setRules(r.data); }).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(() => { load(); api.templates().then(setTpls).catch(() => {}); }, []);
  const tpl = tpls.find(t => `${t.name}|${t.language}` === pick);
  const choose = (v: string) => { setPick(v); const t = tpls.find(x => `${x.name}|${x.language}` === v); setParams(t ? Array.from({ length: t.body_params }, (_, i) => (i === 0 ? { source: "contact_name" as const, fallback: "there" } : { source: "static" as const, value: "" })) : []); };
  const valid = name.trim().length >= 3 && !!tpl && params.every(p => p.source === "contact_name" || p.value.trim());
  const create = () => { if (!tpl) return; setErr(""); api.createRule({ name: name.trim(), kind, template_name: tpl.name, template_language_code: tpl.language, language: tpl.language.startsWith("kn") ? "kn" : "en", audience, template_params: params, days_before: kind === "renewal" ? days : 0, ...(sender ? { sender_phone_number_id: sender } : {}) })
    .then(() => { setOpen(false); setName(""); setPick(""); setAudience("language"); setParams([]); load(); }).catch(e => setErr(e.message)); };
  const toggle = (r: Rule) => { if (!r.enabled && !confirm(`Turn on “${r.name}”?\n\nWhen the automation engine is running, matching opted-in contacts will be messaged automatically between 9am and 8pm.`)) return; api.toggleRule(r.id, !r.enabled).then(load).catch(e => setErr(e.message)); };
  const preview = (r: Rule) => api.previewRule(r.id).then(p => setPrev(v => ({ ...v, [r.id]: `${p.would_send} would be messaged now${p.already_sent ? `, ${p.already_sent} already done` : ""}${p.over_limit ? " (over the safety limit, would be skipped)" : ""}${p.sample.length ? ": " + p.sample.map(s => s.display_name || s.phone_e164).join(", ") : ""}` }))).catch(e => setErr(e.message));
  return <><Head eyebrow="AUTOMATION" title="Automation rules" sub="Send birthday greetings and renewal reminders automatically to opted-in contacts, using approved templates." /><Err msg={err} />
    <div className="card pad" style={{ marginBottom: 16, borderLeft: `4px solid ${engine ? "var(--green)" : "var(--warn, #d9a441)"}` }}>
      <b>{engine ? (dry ? "Engine is ON, in dry-run: rules run but nothing reaches WhatsApp." : "Engine is ON: enabled rules send real messages.") : "Engine is OFF: no rule sends anything, whatever its switch says."}</b>
      <div className="cell-sub">{engine ? "Rules are checked every 15 minutes, only between 9am and 8pm India time. Each person is messaged once per occasion, and at most 200 per rule per run." : "To switch the engine on, set AUTOMATION_ENABLED=true in the server settings. Nothing is sent until then."}</div></div>
    <div className="row" style={{ justifyContent: "flex-end", marginBottom: 12 }}><button className="btn" onClick={() => setOpen(o => !o)}><Plus size={16} />New rule</button></div>
    {open && <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16, maxWidth: 720 }}>
      <label className="field"><span>Rule name</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Birthday greeting (English)" /></label>
      <div className="grid2"><label className="field"><span>When</span><select className="input" value={kind} onChange={e => setKind(e.target.value as "birthday" | "renewal")}><option value="birthday">On the contact’s birthday</option><option value="renewal">Before membership ends</option></select></label>
        {kind === "renewal" && <label className="field"><span>Days before expiry</span><input className="input" type="number" min={0} max={60} value={days} onChange={e => setDays(Number(e.target.value))} /></label>}</div>
      <label className="field"><span>Approved template (its language decides who receives it)</span><select className="input" value={pick} onChange={e => choose(e.target.value)}><option value="">Choose a template…</option>{tpls.map(t => <option key={t.name + t.language} value={`${t.name}|${t.language}`} disabled={!!t.unsupported}>{t.name} · {t.language}{t.unsupported ? " (not supported)" : ""}</option>)}</select></label>
      <SenderPicker value={sender} onChange={setSender} />
      {tpl && <div className="cell-sub" style={{ whiteSpace: "pre-wrap" }}>{tpl.body}</div>}
      <label className="field"><span>Who receives it</span><select className="input" value={audience} onChange={e => setAudience(e.target.value as "language" | "all")}><option value="language">Only contacts whose language matches the template</option><option value="all">Everyone opted in (for a template with English and Kannada together)</option></select></label>
      {params.map((p, i) => <div key={i} className="grid2"><label className="field"><span>{`{{${i + 1}}}`}</span><select className="input" value={p.source} onChange={e => setParams(v => v.map((x, j) => (j === i ? (e.target.value === "static" ? { source: "static", value: "" } : { source: "contact_name", fallback: "there" }) : x)))}><option value="contact_name">Contact’s name</option><option value="static">Fixed text</option></select></label>
        {p.source === "static" && <label className="field"><span>Text</span><input className="input" value={p.value} onChange={e => setParams(v => v.map((x, j) => (j === i ? { source: "static", value: e.target.value } : x)))} /></label>}</div>)}
      <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}><button className="btn sec" onClick={() => setOpen(false)}>Cancel</button><button className="btn" disabled={!valid} onClick={create}>Save rule (starts off)</button></div></div>}
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {rules.map(r => <div key={r.id} className="card pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div><b>{r.name}</b><div className="cell-sub">{r.kind === "birthday" ? "On the birthday" : `${r.days_before} days before membership ends`} · {r.template_name} · {r.audience === "all" ? "Everyone opted in" : (r.language === "kn" ? "Kannada" : "English") + " contacts"}</div></div>
          <div className="row" style={{ gap: 8 }}><span className={"chip " + (r.enabled ? "ok" : "warn")}>{r.enabled ? "On" : "Off"}</span>
            <button className="btn sec" onClick={() => preview(r)}><Eye size={16} />Who gets it now</button><button className="btn sec" onClick={() => toggle(r)}>{r.enabled ? "Turn off" : "Turn on"}</button>
            <button className="iconbtn" aria-label="Delete rule" onClick={() => { if (confirm(`Delete “${r.name}”?`)) api.deleteRule(r.id).then(load).catch(e => setErr(e.message)); }}><Trash2 size={18} /></button></div></div>
        {prev[r.id] && <div className="cell-sub">{prev[r.id]}</div>}
        {r.last_run_at && <div className="cell-sub">Last run {new Date(r.last_run_at).toLocaleString("en-IN")}: {r.last_result}</div>}</div>)}
      {!rules.length && !busy && <div className="card pad cell-sub" style={{ textAlign: "center" }}>No rules yet. A new rule always starts Off.</div>}</div></>;
}

/* ---------- AI campaign assistant (drafting helper) ---------- */
const OCC: { key: string; en: string; kn: string }[] = [
  { key: "ny", en: "New Year", kn: "ಹೊಸ ವರ್ಷದ" }, { key: "sankranti", en: "Makar Sankranti", kn: "ಸಂಕ್ರಾಂತಿಯ" }, { key: "republic", en: "Republic Day", kn: "ಗಣರಾಜ್ಯೋತ್ಸವದ" },
  { key: "shivaratri", en: "Maha Shivaratri", kn: "ಮಹಾ ಶಿವರಾತ್ರಿಯ" }, { key: "holi", en: "Holi", kn: "ಹೋಳಿ" }, { key: "ugadi", en: "Ugadi", kn: "ಯುಗಾದಿಯ" }, { key: "independence", en: "Independence Day", kn: "ಸ್ವಾತಂತ್ರ್ಯ ದಿನದ" },
  { key: "ganesh", en: "Ganesh Chaturthi", kn: "ಗಣೇಶ ಚತುರ್ಥಿಯ" }, { key: "dussehra", en: "Dussehra", kn: "ದಸರಾ" }, { key: "diwali", en: "Diwali", kn: "ದೀಪಾವಳಿಯ" }, { key: "rajyotsava", en: "Kannada Rajyotsava", kn: "ಕನ್ನಡ ರಾಜ್ಯೋತ್ಸವದ" }, { key: "xmas", en: "Christmas", kn: "ಕ್ರಿಸ್ಮಸ್" },
];
type Draft = { lang: "en" | "kn"; name: string; category: "MARKETING" | "UTILITY"; body: string; footer: string; samples: string[] };
function makeDrafts(occ: string, custom: { en: string; kn: string }, offer: boolean, langs: ("en" | "kn")[]): Draft[] {
  const o = OCC.find(x => x.key === occ); const en = o?.en ?? custom.en.trim(); const kn = o?.kn ?? custom.kn.trim(); const slug = (o?.key ?? en.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")) || "offer"; const out: Draft[] = [];
  const FE = "Reply STOP to opt out", FK = "ನಿಲ್ಲಿಸಲು STOP ಎಂದು ಉತ್ತರಿಸಿ";
  if (occ === "birthday") {
    if (langs.includes("en")) out.push({ lang: "en", name: "gfk_birthday_wish", category: "MARKETING", body: "Happy birthday, {{1}}! 🎂 Everyone at Gold Fitness Kengeri wishes you a healthy and strong year ahead. Come in and celebrate with a workout!", footer: FE, samples: ["Ravi"] });
    if (langs.includes("kn")) out.push({ lang: "kn", name: "gfk_birthday_wish_kn", category: "MARKETING", body: "ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು {{1}}! 🎂 ಗೋಲ್ಡ್ ಫಿಟ್ನೆಸ್ ಕೆಂಗೇರಿಯ ಎಲ್ಲರ ಕಡೆಯಿಂದ ಈ ವರ್ಷ ಆರೋಗ್ಯವಾಗಿರಲಿ. ಜಿಮ್‌ಗೆ ಬಂದು ಸಂಭ್ರಮಿಸಿ!", footer: FK, samples: ["ರವಿ"] });
    return out;
  }
  if (occ === "renewal") {
    if (langs.includes("en")) out.push({ lang: "en", name: "gfk_renewal_reminder", category: "UTILITY", body: "Hi {{1}}, your Gold Fitness Kengeri membership ends on {{2}}. Renew before then to keep your slot and your progress going. Reply to this message or visit the front desk.", footer: FE, samples: ["Ravi", "15 January"] });
    if (langs.includes("kn")) out.push({ lang: "kn", name: "gfk_renewal_reminder_kn", category: "UTILITY", body: "ನಮಸ್ಕಾರ {{1}}, ನಿಮ್ಮ ಗೋಲ್ಡ್ ಫಿಟ್ನೆಸ್ ಕೆಂಗೇರಿ ಸದಸ್ಯತ್ವ {{2}} ರಂದು ಮುಕ್ತಾಯವಾಗುತ್ತದೆ. ನಿಮ್ಮ ಪ್ರಗತಿ ಮುಂದುವರಿಯಲು ಅದಕ್ಕೂ ಮೊದಲು ನವೀಕರಿಸಿ. ಈ ಸಂದೇಶಕ್ಕೆ ಉತ್ತರಿಸಿ ಅಥವಾ ರಿಸೆಪ್ಷನ್‌ಗೆ ಬನ್ನಿ.", footer: FK, samples: ["ರವಿ", "15 ಜನವರಿ"] });
    return out;
  }
  if (langs.includes("en") && en) out.push({ lang: "en", name: `gfk_${slug}_${offer ? "offer" : "wishes"}`, category: "MARKETING", footer: FE,
    body: offer ? `Hi {{1}}, warm ${en} wishes from Gold Fitness Kengeri! 🎉 {{2}}. This offer is valid till {{3}}. Visit the gym or reply to this message to know more.` : `Hi {{1}}, warm ${en} wishes from the whole Gold Fitness Kengeri family! Stay fit and stay strong. See you at the gym.`,
    samples: offer ? ["Ravi", "20% off on 6-month memberships", "15 January"] : ["Ravi"] });
  if (langs.includes("kn") && kn) out.push({ lang: "kn", name: `gfk_${slug}_${offer ? "offer" : "wishes"}_kn`, category: "MARKETING", footer: FK,
    body: offer ? `ನಮಸ್ಕಾರ {{1}}, ಗೋಲ್ಡ್ ಫಿಟ್ನೆಸ್ ಕೆಂಗೇರಿಯಿಂದ ${kn} ಶುಭಾಶಯಗಳು! 🎉 {{2}}. ಈ ಆಫರ್ {{3}} ವರೆಗೆ ಮಾನ್ಯವಾಗಿರುತ್ತದೆ. ಜಿಮ್‌ಗೆ ಭೇಟಿ ನೀಡಿ ಅಥವಾ ಈ ಸಂದೇಶಕ್ಕೆ ಉತ್ತರಿಸಿ.` : `ನಮಸ್ಕಾರ {{1}}, ಗೋಲ್ಡ್ ಫಿಟ್ನೆಸ್ ಕೆಂಗೇರಿ ಕುಟುಂಬದ ಕಡೆಯಿಂದ ${kn} ಶುಭಾಶಯಗಳು! ಆರೋಗ್ಯವಾಗಿರಿ, ಜಿಮ್‌ನಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.`,
    samples: offer ? ["ರವಿ", "6 ತಿಂಗಳ ಸದಸ್ಯತ್ವಕ್ಕೆ 20% ರಿಯಾಯಿತಿ", "15 ಜನವರಿ"] : ["ರವಿ"] });
  return out;
}
/** The rules Meta enforces on a template body, checked before you submit. */
export function checkDraft(body: string): [boolean, string][] {
  const ph = body.match(/\{\{\d+\}\}/g) ?? []; const words = body.replace(/\{\{\d+\}\}/g, "x").split(/\s+/).filter(Boolean).length; const emoji = (body.match(/\p{Extended_Pictographic}/gu) ?? []).length;
  return [[body.length <= 1024, `Up to 1024 characters (${body.length})`], [!/^\s*\{\{\d+\}\}/.test(body) && !/\{\{\d+\}\}[\s.!?]*$/.test(body), "Does not start or end with a variable"], [!/\{\{\d+\}\}[\s,.\-]*\{\{\d+\}\}/.test(body), "No two variables side by side"],
    [ph.length === 0 || words / ph.length >= 3, "Plenty of words around each variable"], [emoji <= 10, `At most 10 emoji (${emoji})`], [!/\n{3,}/.test(body), "No more than one blank line in a row"]];
}
export function AssistantPage() {
  const [occ, setOcc] = useState("ny"); const [cen, setCen] = useState(""); const [ckn, setCkn] = useState(""); const [offer, setOffer] = useState(true); const [lang, setLang] = useState<"both" | "en" | "kn">("both"); const [copied, setCopied] = useState("");
  const drafts = useMemo(() => makeDrafts(occ, { en: cen, kn: ckn }, offer, lang === "both" ? ["en", "kn"] : [lang]), [occ, cen, ckn, offer, lang]);
  const copy = (k: string, t: string) => { navigator.clipboard?.writeText(t).then(() => { setCopied(k); setTimeout(() => setCopied(""), 1500); }); };
  return <><Head eyebrow="AUTOMATION" title="AI campaign assistant" sub="Draft English and Kannada template wording that follows Meta’s rules. Nothing is sent or submitted from here." />
    <div className="card pad" style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 760, marginBottom: 16 }}>
      <div className="grid2"><label className="field"><span>What is it for?</span><select className="input" value={occ} onChange={e => setOcc(e.target.value)}>{OCC.map(o => <option key={o.key} value={o.key}>{o.en}</option>)}<option value="birthday">Birthday greeting</option><option value="renewal">Membership renewal reminder</option><option value="custom">Something else…</option></select></label>
        <label className="field"><span>Language</span><select className="input" value={lang} onChange={e => setLang(e.target.value as "both" | "en" | "kn")}><option value="both">English and Kannada</option><option value="en">English only</option><option value="kn">Kannada only</option></select></label></div>
      {occ === "custom" && <div className="grid2"><label className="field"><span>Occasion in English</span><input className="input" value={cen} onChange={e => setCen(e.target.value)} placeholder="e.g. Gym anniversary" /></label><label className="field"><span>Occasion in Kannada (optional)</span><input className="input" value={ckn} onChange={e => setCkn(e.target.value)} /></label></div>}
      {occ !== "birthday" && occ !== "renewal" && <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={offer} onChange={e => setOffer(e.target.checked)} />Include an offer and an end date (two more variables)</label>}</div>
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {drafts.map(d => { const checks = checkDraft(d.body); const ok = checks.every(c => c[0]); const k = d.name; return <div key={k} className="card pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}><div><b>{d.name}</b><div className="cell-sub">{d.lang === "kn" ? "Kannada (kn)" : "English (en)"} · {d.category === "UTILITY" ? "Utility" : "Marketing"} · {d.samples.length} variable{d.samples.length === 1 ? "" : "s"}</div></div><span className={"chip " + (ok ? "ok" : "bad")}>{ok ? "Passes the checks" : "Needs changes"}</span></div>
        <div style={{ background: "var(--card2, #1d2a3a)", borderRadius: 12, padding: 12, whiteSpace: "pre-wrap" }}>{d.body}<div className="cell-sub" style={{ marginTop: 6 }}>{d.footer}</div></div>
        <div className="cell-sub">Sample values for Meta: {d.samples.map((s, i) => `{{${i + 1}}} = ${s}`).join(" · ")}</div>
        <div className="row" style={{ flexWrap: "wrap", gap: 12 }}>{checks.map(([p, t]) => <span key={t} className="cell-sub" style={{ color: p ? undefined : "var(--bad)" }}>{p ? "✓" : "✗"} {t}</span>)}</div>
        <div className="row" style={{ gap: 8 }}><button className="btn sec" onClick={() => copy(k, `${d.name}\n${d.lang}\n${d.category}\n\n${d.body}\n\nFooter: ${d.footer}\nSamples: ${d.samples.join(" | ")}`)}><Copy size={16} />{copied === k ? "Copied" : "Copy"}</button></div></div>; })}
      {!drafts.length && <div className="card pad cell-sub">Type the occasion name to see drafts.</div>}</div>
    <p className="cell-sub" style={{ marginTop: 12 }}>These drafts come from built-in wording, not a live AI model, so they are predictable and you can see exactly what will be sent. Have a Kannada speaker read the Kannada before you use it. To submit one to Meta, copy it and ask Claude to submit it; Meta usually approves within minutes to a day. Renewal reminders are drafted as Utility, but Meta may re-classify any template as Marketing.</p></>;
}
