import { useEffect, useState } from "react";
import { LayoutDashboard, LogOut, MessageCircle, Send, Users } from "lucide-react";
import { api, DEMO, supabase, type Campaign } from "./api";
import Contacts from "./Contacts";
import Campaigns, { summarize } from "./Campaigns";
import Composer from "./Composer";
import { Err, Stat, fmt } from "./ui";

type Tab = "overview" | "contacts" | "campaigns" | "new";

export default function App() {
  const [session, setSession] = useState<boolean | null>(DEMO ? true : null); const [email, setEmail] = useState(DEMO ? "demo@owner" : "");
  useEffect(() => {
    if (DEMO || !supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(!!data.session); setEmail(data.session?.user.email ?? ""); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(!!s); setEmail(s?.user.email ?? ""); });
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === null) return null;
  if (!session) return <Login />;
  return <Home email={email} />;
}

function Login() {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const configured = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase!.auth.signInWithPassword({ email, password: pw });
    if (error) setErr("Email or password is incorrect"); else { try { await api.me(); } catch (x: any) { await supabase!.auth.signOut(); setErr(x.message || "This account is not the owner"); } }
    setBusy(false);
  };
  return <div className="loginwrap"><div className="logo"><span className="mark"><MessageCircle size={20} /></span>Gold Fitness Kengeri · WhatsApp Sender</div>
    <form className="card logincard" onSubmit={go}>
      <div><h1 style={{ fontSize: 22 }}>Owner sign in</h1><p className="sub">Private workspace. Only the gym owner can sign in.</p></div>
      {!configured && <Err msg="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart." />}
      <label className="field"><span>Email</span><input className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label className="field"><span>Password</span><input className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required /></label>
      <Err msg={err} />
      <button className="btn" disabled={busy || !configured} style={{ justifyContent: "center" }}>{busy ? "Signing in…" : "Sign in"}</button>
    </form></div>;
}

function Home({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  const nav: [Tab, string, React.ReactNode][] = [["overview", "Overview", <LayoutDashboard size={20} />], ["contacts", "Contacts", <Users size={20} />], ["campaigns", "Campaigns", <Send size={20} />]];
  return <>
    <header className="topbar"><div className="logo"><span className="mark"><MessageCircle size={18} /></span>GFK WhatsApp Sender</div><div className="sp" />
      {DEMO && <span className="chip warn">Demo data</span>}<span className="who">{email}</span>
      {!DEMO && <button className="btn sec" style={{ color: "#fff", borderColor: "#ffffff88", minHeight: 34 }} onClick={() => supabase!.auth.signOut()}><LogOut size={16} />Sign out</button>}</header>
    <div className="shell"><nav className="nav" aria-label="Main">{nav.map(([k, l, i]) => <button key={k} className={tab === k || (k === "campaigns" && tab === "new") ? "on" : ""} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined}>{i}{l}</button>)}</nav>
      <main className="main">
        {tab === "overview" && <Overview go={setTab} />}
        {tab === "contacts" && <Contacts />}
        {tab === "campaigns" && <Campaigns onNew={() => setTab("new")} />}
        {tab === "new" && <Composer onDone={() => setTab("campaigns")} />}
      </main></div></>;
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const [total, setTotal] = useState<number | null>(null); const [camps, setCamps] = useState<Campaign[]>([]); const [err, setErr] = useState("");
  useEffect(() => { (async () => { try { const [c, k] = await Promise.all([api.contacts(0, 1), api.campaigns()]); setTotal(c.total); setCamps(k); } catch (e: any) { setErr(e.message); } })(); }, []);
  const t = camps.reduce((a, c) => { const s = summarize(c); return { sent: a.sent + s.sent, delivered: a.delivered + s.delivered, read: a.read + s.read, failed: a.failed + s.failed }; }, { sent: 0, delivered: 0, read: 0, failed: 0 });
  return <>
    <div className="head"><div><h1>Overview</h1><p className="sub">Gold Fitness Kengeri · WhatsApp campaigns</p></div><button className="btn" onClick={() => go("new")}><Send size={18} />New campaign</button></div>
    <Err msg={err} />
    <div className="stats"><Stat label="Contacts" value={total === null ? "…" : fmt(total)} /><Stat label="Messages sent" value={fmt(t.sent)} /><Stat label="Delivered" value={fmt(t.delivered)} note={t.sent ? `${Math.round(t.delivered / t.sent * 100)}% of sent` : undefined} /><Stat label="Read" value={fmt(t.read)} note={t.failed ? `${fmt(t.failed)} failed` : undefined} /></div>
    <div className="card pad"><h2 style={{ fontSize: 17, marginBottom: 6 }}>Before you send</h2><p className="hint" style={{ margin: 0 }}>Only contacts with a recorded opt-in can be selected. Anyone who replies STOP is suppressed automatically. Use templates that Meta has approved.</p></div>
  </>;
}
