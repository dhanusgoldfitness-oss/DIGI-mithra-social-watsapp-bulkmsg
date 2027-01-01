import { useEffect, useState } from "react";
import InstallApp from "./Install";
import {
  Activity, BarChart3, Bell, Cake, CalendarClock, CalendarDays, CheckCircle2,
  ChevronRight, CircleHelp, ContactRound, Database, FileUp, FileText, FolderOpen,
  Gauge, Image, Menu, Search, LayoutDashboard, LogOut, MessageCircle, MessagesSquare, Plug,
  RefreshCw, Send, Settings, Smartphone, ShieldCheck, Sparkles, Tags, Users, Workflow,
  type LucideIcon
} from "lucide-react";
import { api, DEMO, supabase, type Campaign } from "./api";
import Contacts from "./Contacts";
import Campaigns, { summarize } from "./Campaigns";
import Composer from "./Composer";
import { Err, Stat, fmt } from "./ui";
import { LabelsPage } from "./Labels";
import { AssistantPage, AutomationPage, DatesPage } from "./Phase3";
import { NumbersPage } from "./Numbers";
import { ConnectionPage, ConsentPage, DeliveryPage, HealthPage, ImportPage, AnalyticsPage, ConversationsPage, InboxPage, LogsPage, MediaPage, OffersPage, ScheduledPage, SettingsPage, TemplatesPage } from "./Screens";

type Tab =
  | "overview" | "analytics" | "contacts" | "import" | "groups" | "segments" | "consent"
  | "new" | "campaigns" | "scheduled" | "templates" | "media" | "conversations"
  | "inbox" | "delivery" | "automation" | "birthdays" | "renewals" | "offers"
  | "ai" | "numbers" | "connection" | "health" | "logs" | "settings";

type NavItem = { id: Tab; label: string; icon: LucideIcon; description: string; ready?: boolean; phase?: 2 | 3 };
type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  { label: "Overview", items: [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard, description: "Campaign and contact overview.", ready: true },
    { id: "analytics", label: "Analytics & reports", icon: BarChart3, description: "Performance trends, delivery metrics and downloadable campaign reports.", ready: true }
  ]},
  { label: "Contacts", items: [
    { id: "contacts", label: "All contacts", icon: ContactRound, description: "Search and manage your customer contact records.", ready: true },
    { id: "import", label: "Import contacts", icon: FileUp, description: "Import CSV and Excel files with consent evidence.", ready: true },
    { id: "groups", label: "Contact groups", icon: Users, description: "Organize contacts into reusable customer groups.", ready: true },
    { id: "segments", label: "Tags & segments", icon: Tags, description: "Build reusable filters by language, membership or customer type.", ready: true },
    { id: "consent", label: "Consent & suppression", icon: ShieldCheck, description: "Review opt-in evidence, opt-outs and suppressed numbers.", ready: true }
  ]},
  { label: "Campaigns", items: [
    { id: "new", label: "Create campaign", icon: Send, description: "Build a new campaign with approved WhatsApp templates.", ready: true },
    { id: "campaigns", label: "All campaigns", icon: FolderOpen, description: "Review drafts, queued, active and completed campaigns.", ready: true },
    { id: "scheduled", label: "Scheduled campaigns", icon: CalendarClock, description: "Review and manage campaigns scheduled for later.", ready: true },
    { id: "templates", label: "Message templates", icon: FileText, description: "Browse approved Meta templates and their required parameters.", ready: true },
    { id: "media", label: "Media library", icon: Image, description: "Manage campaign images, videos and documents.", ready: true }
  ]},
  { label: "Messaging", items: [
    { id: "conversations", label: "Live conversations", icon: MessagesSquare, description: "Review customer conversations and replies.", ready: true },
    { id: "inbox", label: "Incoming messages", icon: Bell, description: "Review inbound messages and customer requests.", ready: true },
    { id: "delivery", label: "Delivery monitor", icon: CheckCircle2, description: "Track sent, delivered, read, failed and suppressed messages.", ready: true }
  ]},
  { label: "Automation", items: [
    { id: "automation", label: "Automation rules", icon: Workflow, description: "Configure consent-aware messaging workflows.", ready: true },
    { id: "birthdays", label: "Birthday campaigns", icon: Cake, description: "Plan birthday greetings using approved templates.", ready: true },
    { id: "renewals", label: "Membership renewals", icon: RefreshCw, description: "Plan membership expiry and renewal reminders.", ready: true },
    { id: "offers", label: "Festival & special offers", icon: CalendarDays, description: "Organize festival and promotional campaigns.", ready: true },
    { id: "ai", label: "AI campaign assistant", icon: Sparkles, description: "Prepare Kannada and English campaign copy for owner review.", ready: true }
  ]},
  { label: "System", items: [
    { id: "numbers", label: "WhatsApp numbers", icon: Smartphone, description: "Add and manage the WhatsApp numbers you send from.", ready: true },
    { id: "connection", label: "WhatsApp API", icon: Plug, description: "Inspect the Meta WhatsApp connection and template configuration.", ready: true },
    { id: "health", label: "System health", icon: Activity, description: "Inspect API, database, Redis and worker health.", ready: true },
    { id: "logs", label: "Activity & audit logs", icon: Gauge, description: "Review owner actions and campaign activity.", ready: true },
    { id: "settings", label: "Settings", icon: Settings, description: "Manage application preferences and owner settings.", ready: true }
  ]}
];

export default function App() {
  const [session, setSession] = useState<boolean | null>(DEMO ? true : null);
  const [email, setEmail] = useState(DEMO ? "demo@owner" : "");
  useEffect(() => {
    if (DEMO || !supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(!!data.session); setEmail(data.session?.user.email ?? ""); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(!!s); setEmail(s?.user.email ?? ""); });
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === null) return <div className="boot"><span className="boot-mark"><MessageCircle size={20}/></span>Loading owner workspace…</div>;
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
  return <div className="loginwrap"><div className="logo"><span className="mark"><MessageCircle size={20}/></span>Gold Fitness Kengeri · WhatsApp Sender</div>
    <form className="card logincard" onSubmit={go}>
      <div><h1 style={{fontSize:22}}>Owner sign in</h1><p className="sub">Private workspace. Only the gym owner can sign in.</p></div>
      {!configured && <Err msg="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart."/>}
      <label className="field"><span>Email</span><input className="input" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
      <label className="field"><span>Password</span><input className="input" type="password" autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} required/></label>
      <Err msg={err}/>
      <button className="btn" disabled={busy||!configured} style={{justifyContent:"center"}}>{busy?"Signing in…":"Sign in"}</button>
    </form>
    <p className="legal-links"><a href="/privacy/">Privacy Policy</a> · <a href="/terms/">Terms of Service</a></p>
  </div>;
}

function Home({email}:{email:string}) {
  const [tab,setTab]=useState<Tab>("overview");
  const [draftName,setDraftName]=useState("");
  const [draftIds,setDraftIds]=useState<string[]>([]);
  const [query,setQuery]=useState(""); const [menu,setMenu]=useState(false);
  const active=groups.flatMap(g=>g.items).find(i=>i.id===tab)!;
  const search=(v:string)=>{setQuery(v);if(v&&tab!=="contacts"&&tab!=="campaigns")setTab("campaigns");};
  return <div className="app-frame">
    <div className={"nav-backdrop"+(menu?" show":"")} onClick={()=>setMenu(false)} aria-hidden="true"/>
    <aside className={"sidebar"+(menu?" open":"")} aria-label="Primary navigation">
      <div className="brand-lockup"><span className="brand-mark">G</span><div className="brand-copy"><b>GFK <span>SENDER</span></b><small>GOLD FITNESS KENGERI</small></div></div>
      <nav className="nav-scroll">
        {groups.map(group=><section className="nav-group" key={group.label}>
          <div className="nav-group-label">{group.label}</div>
          {group.items.map(item=>{const Icon=item.icon;const selected=tab===item.id||(item.id==="campaigns"&&tab==="new");return <button key={item.id} className={"nav-item"+(selected?" active":"")+(item.ready?"":" soon")} onClick={()=>{setTab(item.id);setMenu(false);}} title={item.ready?item.label:item.label+" (planned)"} aria-label={item.label} aria-current={selected?"page":undefined}><Icon size={18} strokeWidth={selected?2.3:1.8}/><span className="nav-label">{item.label}</span>{!item.ready&&<span className="nav-soon">Soon</span>}</button>;})}
        </section>)}
      </nav>
      <div className="sidebar-bottom"><InstallApp/><div className="sidebar-status"><span className="status-orb"/><span>{DEMO?"Demo workspace":"Secure owner workspace"}</span></div>{!DEMO&&<button className="btn sec signout" onClick={()=>supabase!.auth.signOut()}><LogOut size={15}/>Sign out</button>}</div>
    </aside>
    <div className="app-main">
      <header className="topbar">
        <button className="menu-btn" onClick={()=>setMenu(m=>!m)} aria-label={menu?"Close menu":"Open menu"} aria-expanded={menu}><Menu size={22}/></button>
        <label className="topsearch"><Search size={16}/><input value={query} onChange={e=>search(e.target.value)} placeholder="Search campaigns and contacts" aria-label="Search campaigns and contacts"/></label>
        <div className="topbar-spacer"/>
        {DEMO&&<span className="chip warn">Demo data</span>}
        <span className="biz-name">Gold Fitness Kengeri</span>
        <div className="avatar-wrap"><button className="owner-avatar" aria-label="Account menu" aria-expanded={menu} onClick={()=>setMenu(m=>!m)}>{(email||"O").slice(0,1).toUpperCase()}</button>
          {menu&&<div className="avatar-menu" role="menu"><div className="avatar-email">{email||"Owner"}</div>{!DEMO&&<button role="menuitem" onClick={()=>supabase!.auth.signOut()}><LogOut size={15}/>Sign out</button>}</div>}</div>
      </header>
      <main className="main-content">
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={13}/><b>{active.label}</b></div>
        {tab==="overview"&&<Overview go={setTab}/>}
        {tab==="analytics"&&<AnalyticsPage/>}
        {tab==="contacts"&&<Contacts query={query}/>}
        {tab==="campaigns"&&<Campaigns onNew={()=>setTab("new")} query={query}/>}
        {tab==="new"&&<Composer key={draftName+draftIds.length} initialName={draftName} initialIds={draftIds} onDone={()=>{setDraftName("");setDraftIds([]);setTab("campaigns");}}/>}
        {tab==="offers"&&<OffersPage onPlan={n=>{setDraftName(n);setTab("new");}}/>}
        {tab==="import"&&<ImportPage onDone={()=>{}}/>}
        {tab==="consent"&&<ConsentPage/>}
        {tab==="templates"&&<TemplatesPage/>}
        {tab==="groups"&&<LabelsPage kind="group" onSend={(ids,n)=>{setDraftIds(ids);setDraftName(n+" offer");setTab("new");}}/>}
        {tab==="segments"&&<LabelsPage kind="tag" onSend={(ids,n)=>{setDraftIds(ids);setDraftName(n+" offer");setTab("new");}}/>}
        {tab==="inbox"&&<InboxPage/>}
        {tab==="birthdays"&&<DatesPage kind="birthday" onSend={(ids,n)=>{setDraftIds(ids);setDraftName(n);setTab("new");}}/>}
        {tab==="renewals"&&<DatesPage kind="renewal" onSend={(ids,n)=>{setDraftIds(ids);setDraftName(n);setTab("new");}}/>}
        {tab==="automation"&&<AutomationPage/>}
        {tab==="ai"&&<AssistantPage/>}
        {tab==="conversations"&&<ConversationsPage/>}
        {tab==="media"&&<MediaPage/>}
        {tab==="logs"&&<LogsPage/>}
        {tab==="delivery"&&<DeliveryPage/>}
        {tab==="scheduled"&&<ScheduledPage go={t=>setTab(t)}/>}
        {tab==="numbers"&&<NumbersPage/>}
        {tab==="connection"&&<ConnectionPage/>}
        {tab==="health"&&<HealthPage/>}
        {tab==="settings"&&<SettingsPage email={email}/>}
        {!active.ready&&<ModulePage item={active}/>}
      </main>
    </div>
  </div>;
}

function ModulePage({item}:{item:NavItem}) {
  const Icon=item.icon;
  return <section className="module-page">
    <div className="module-heading"><div className="module-icon"><Icon size={23}/></div><div><div className="eyebrow">GFK WHATSAPP COMMAND CENTER</div><h1>{item.label}</h1><p>{item.description}</p></div></div>
    <div className="module-notice"><div className="notice-icon"><CircleHelp size={19}/></div><div><b>{item.phase?`Planned · Phase ${item.phase}`:"Coming soon"}</b><p>This section is in the navigation, but it does not do anything yet. {item.phase===3?"It is part of the automation phase and will only send to opted-in contacts with approved templates.":"It is planned after the core sending screens."}</p></div></div>
    <div className="module-grid">
      <div className="module-card"><span className="module-card-icon"><ShieldCheck size={18}/></span><b>Owner-only access</b><p>Protected by the GFK owner authentication flow.</p></div>
      <div className="module-card"><span className="module-card-icon"><Database size={18}/></span><b>Dedicated data layer</b><p>Uses the separate GFK WhatsApp Sender backend and database.</p></div>
    </div>
  </section>;
}

function Overview({go}:{go:(t:Tab)=>void}) {
  const [total,setTotal]=useState<number|null>(null);const [camps,setCamps]=useState<Campaign[]>([]);const [err,setErr]=useState("");
  useEffect(()=>{(async()=>{try{const [c,k]=await Promise.all([api.contacts(0,1),api.campaigns()]);setTotal(c.total);setCamps(k);}catch(e:any){setErr(e.message);}})();},[]);
  const t=camps.reduce((a,c)=>{const s=summarize(c);return{sent:a.sent+s.sent,delivered:a.delivered+s.delivered,read:a.read+s.read,failed:a.failed+s.failed};},{sent:0,delivered:0,read:0,failed:0});
  return <>
    <div className="page-heading"><div><div className="eyebrow">OWNER OVERVIEW</div><h1>Dashboard</h1><p className="sub">Your Gold Fitness Kengeri messaging activity at a glance.</p></div><button className="btn" onClick={()=>go("new")}><Send size={17}/>Create campaign</button></div>
    <Err msg={err}/>
    <div className="stats"><Stat label="Contacts" value={total===null?"…":fmt(total)}/><Stat label="Messages sent" value={fmt(t.sent)}/><Stat label="Delivered" value={fmt(t.delivered)} note={t.sent?`${Math.round(t.delivered/t.sent*100)}% of sent`:undefined}/><Stat label="Read" value={fmt(t.read)} note={t.failed?`${fmt(t.failed)} failed`:undefined}/></div>
    <div className="dashboard-grid">
      <div className="card dashboard-panel"><div className="panel-title"><div><div className="eyebrow">QUICK ACTIONS</div><h2>Campaign workspace</h2></div><Send size={19}/></div><p className="hint">Create a campaign, review its recipients and monitor delivery.</p><div className="quick-actions"><button onClick={()=>go("new")}><span><Send size={18}/></span><b>New campaign</b><ChevronRight size={16}/></button><button onClick={()=>go("contacts")}><span><Users size={18}/></span><b>Manage contacts</b><ChevronRight size={16}/></button><button onClick={()=>go("campaigns")}><span><FolderOpen size={18}/></span><b>Campaign history</b><ChevronRight size={16}/></button></div></div>
      <div className="card dashboard-panel"><div className="panel-title"><div><div className="eyebrow">SAFE MESSAGING</div><h2>Before you send</h2></div><ShieldCheck size={20}/></div><div className="safety-list"><div><CheckCircle2 size={17}/><span>Use approved Meta message templates.</span></div><div><CheckCircle2 size={17}/><span>Select only contacts with recorded opt-in.</span></div><div><CheckCircle2 size={17}/><span>Respect STOP and other opt-out requests.</span></div><div><CheckCircle2 size={17}/><span>Review the recipient list before queueing.</span></div></div></div>
    </div>
  </>;
}
