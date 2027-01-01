import { useEffect, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { api, type WaNumber } from "./api";
import { Head } from "./Screens";
import { Err } from "./ui";

type Step = "form" | "resend" | "code" | "pin" | "done";

export function NumbersPage() {
  const [list, setList] = useState<WaNumber[]>([]); const [def, setDef] = useState<string | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState("");
  const [open, setOpen] = useState(false); const [step, setStep] = useState<Step>("form");
  const [cc, setCc] = useState("91"); const [phone, setPhone] = useState(""); const [name, setName] = useState("Gold Fitness Kengeri");
  const [method, setMethod] = useState<"SMS" | "VOICE">("SMS"); const [code, setCode] = useState(""); const [pin, setPin] = useState(""); const [newId, setNewId] = useState("");
  const load = () => { setBusy(true); setErr(""); api.numbers().then(r => { setList(r.data); setDef(r.default_id); }).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  useEffect(load, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const reset = () => { setOpen(false); setStep("form"); setPhone(""); setCode(""); setPin(""); setNewId(""); };
  const add = () => run(async () => {
    const a = await api.numberPost<{ id: string }>("add", { country_code: cc.trim(), phone: phone.replace(/\D/g, ""), name: name.trim() });
    setNewId(a.id); try { await api.numberPost("request-code", { id: a.id, method }); setStep("code"); } catch (e: any) { load(); reset(); throw new Error(`The number was added, but the code could not be sent: ${e.message} Use Finish setup on it in the list below.`); }
  });
  const resume = (n: WaNumber) => { setOpen(true); setOk(""); setNewId(n.id); setCc(""); setPhone(n.display.replace(/\D/g, "")); setStep("resend"); };
  const resend = () => run(async () => { await api.numberPost("request-code", { id: newId, method }); setStep("code"); });
  const verify = () => run(async () => { await api.numberPost("verify", { id: newId, code: code.trim() }); setStep("pin"); });
  const register = () => run(async () => { await api.numberPost("register", { id: newId, pin }); setStep("done"); setOk("Number added. Pick it under Send from when you create a campaign."); load(); });
  const remove = (n: WaNumber) => { if (!window.confirm(`Remove ${n.display} from this app's WhatsApp account? It will stop sending until you add it again.`)) return; run(async () => { await api.numberPost("remove", { id: n.id }); setOk(`${n.display} removed.`); load(); }); };
  return <><Head eyebrow="SYSTEM" title="WhatsApp numbers" sub="Numbers on your Meta business account. Add one with a verification code, then choose it when you send." right={<><button className="btn sec" onClick={load} disabled={busy}><RefreshCw size={16} />Refresh</button><button className="btn" onClick={() => { setOpen(true); setOk(""); }}><Plus size={16} />Add number</button></>} />
    <Err msg={err} />{ok && <div className="card pad"><span className="chip ok">{ok}</span></div>}
    {open && <div className="card pad">
      {step === "form" && <><h2 style={{ fontSize: 17 }}>Add a number</h2>
        <p className="hint">The number must not be active on the normal WhatsApp or WhatsApp Business app. WhatsApp will send a code to it.</p>
        <div className="row" style={{ gap: 8 }}><label className="field" style={{ width: 90 }}><span>Country code</span><input className="input" inputMode="numeric" value={cc} onChange={e => setCc(e.target.value)} /></label>
          <label className="field" style={{ flex: 1 }}><span>Phone number</span><input className="input" inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)} placeholder="9876543210" /></label></div>
        <label className="field"><span>Business name shown on WhatsApp</span><input className="input" value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span>Send the code by</span><select className="input" value={method} onChange={e => setMethod(e.target.value as "SMS" | "VOICE")}><option value="SMS">Text message (SMS)</option><option value="VOICE">Phone call</option></select></label>
        <div className="row" style={{ gap: 8 }}><button className="btn" disabled={busy || !phone.trim() || !cc.trim() || name.trim().length < 3} onClick={add}>{busy ? "Working…" : "Send code"}</button><button className="btn sec" onClick={reset}>Cancel</button></div></>}
      {step === "resend" && <><h2 style={{ fontSize: 17 }}>Finish adding {phone}</h2><p className="hint">This number is on your account but not verified yet. Ask WhatsApp to send a new code. If it says to wait, try again after the time it gives.</p>
        <label className="field"><span>Send the code by</span><select className="input" value={method} onChange={e => setMethod(e.target.value as "SMS" | "VOICE")}><option value="SMS">Text message (SMS)</option><option value="VOICE">Phone call</option></select></label>
        <div className="row" style={{ gap: 8 }}><button className="btn" disabled={busy} onClick={resend}>{busy ? "Working…" : "Send code"}</button><button className="btn sec" onClick={reset}>Cancel</button></div></>}
      {step === "code" && <><h2 style={{ fontSize: 17 }}>Enter the code</h2><p className="hint">WhatsApp sent a 6-digit code to {cc ? `+${cc} ` : "+"}{phone}.</p>
        <label className="field"><span>6-digit code</span><input className="input" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} /></label>
        <div className="row" style={{ gap: 8 }}><button className="btn" disabled={busy || code.trim().length !== 6} onClick={verify}>{busy ? "Checking…" : "Verify"}</button><button className="btn sec" onClick={reset}>Cancel</button></div></>}
      {step === "pin" && <><h2 style={{ fontSize: 17 }}>Choose a PIN</h2><p className="hint">Pick a 6-digit PIN for this number's two-step verification. Write it down, because you need it if the number is ever moved.</p>
        <label className="field"><span>6-digit PIN</span><input className="input" inputMode="numeric" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} /></label>
        <div className="row" style={{ gap: 8 }}><button className="btn" disabled={busy || pin.length !== 6} onClick={register}>{busy ? "Registering…" : "Finish"}</button><button className="btn sec" onClick={reset}>Cancel</button></div></>}
      {step === "done" && <><p>Done. The number is registered.</p><button className="btn sec" onClick={reset}>Close</button></>}
    </div>}
    <div className="card pad">{list.length === 0 && !busy && <p className="hint">No numbers found.</p>}
      {list.map(n => <div key={n.id} className="row" style={{ justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--line)", gap: 8, flexWrap: "wrap" }}>
        <div><b>{n.display}</b>{n.id === def && <> <span className="chip ok">Default</span></>}<div className="cell-sub">{n.name ?? "No name"} · {n.verified ? "Verified" : "Not verified"}{n.quality ? ` · Quality ${n.quality}` : ""}{n.limit ? ` · Limit ${n.limit.replace("TIER_", "").replace("K", ",000")} a day` : ""}{n.name_status && n.name_status !== "APPROVED" ? ` · Name ${n.name_status.toLowerCase()}` : ""}</div></div>
        {!n.verified && <button className="btn" onClick={() => resume(n)} disabled={busy}>Finish setup</button>}
        {n.id !== def && <button className="btn sec" onClick={() => remove(n)} disabled={busy}><Trash2 size={15} />Remove</button>}</div>)}</div></>;
}
