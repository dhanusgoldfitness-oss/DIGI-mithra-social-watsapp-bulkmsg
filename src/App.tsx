import { useMemo, useState, type ReactNode } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpRight, Ban, Bell, CalendarClock,
  Check, CheckCheck, ChevronDown, CircleHelp, Clock3, FileSpreadsheet,
  FileText, Filter, Image, LayoutDashboard, LifeBuoy, ListFilter, LockKeyhole,
  Menu, MessageCircle, MessageSquare, MoreHorizontal, Plus, Search, Send,
  Settings, ShieldCheck, Sparkles, Users, UsersRound, Video, X, Zap
} from "lucide-react";

type CampaignStatus = "Draft" | "Scheduled" | "Paused" | "Completed";
type Campaign = { id: number; name: string; type: string; audience: string; recipients: number; status: CampaignStatus; updated: string };
type NavItem = { label: string; icon: typeof LayoutDashboard; badge?: string };

const initialCampaigns: Campaign[] = [
  { id: 1, name: "New Year Membership Offer", type: "Marketing · Image", audience: "Eligible active members", recipients: 0, status: "Draft", updated: "Today" },
  { id: 2, name: "Membership Renewal Reminder", type: "Utility · Template", audience: "Expiring members", recipients: 0, status: "Draft", updated: "Yesterday" },
  { id: 3, name: "Gym Holiday Hours", type: "Utility · Template", audience: "All opted-in contacts", recipients: 0, status: "Scheduled", updated: "Dec 30" }
];

const navGroups: { title: string; items: NavItem[] }[] = [
  { title: "WORKSPACE", items: [
    { label: "Overview", icon: LayoutDashboard },
    { label: "Campaigns", icon: Send },
    { label: "Contacts & Audience", icon: Users },
    { label: "Message Builder", icon: MessageSquare },
    { label: "Templates", icon: FileText },
    { label: "Scheduled", icon: CalendarClock }
  ]},
  { title: "MONITORING", items: [
    { label: "Sending Queue", icon: ListFilter },
    { label: "Inbox & Replies", icon: MessageCircle },
    { label: "Analytics", icon: Activity },
    { label: "Message History", icon: Clock3 }
  ]},
  { title: "MANAGEMENT", items: [
    { label: "Consent Manager", icon: ShieldCheck },
    { label: "Suppression List", icon: Ban },
    { label: "Team & Permissions", icon: UsersRound },
    { label: "Meta API Connection", icon: Zap },
    { label: "Settings", icon: Settings }
  ]}
];

export default function App() {
  const [active, setActive] = useState("Overview");
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftAudience, setDraftAudience] = useState("Active members");
  const [draftType, setDraftType] = useState("Approved template");
  const [draftLanguage, setDraftLanguage] = useState("English");
  const [toast, setToast] = useState("");

  const filteredCampaigns = useMemo(() => campaigns.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase())
  ), [campaigns, query]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  function createDraft() {
    if (!draftName.trim()) return;
    setCampaigns(current => [{
      id: Date.now(),
      name: draftName.trim(),
      type: draftType,
      audience: draftAudience,
      recipients: 0,
      status: "Draft",
      updated: "Just now"
    }, ...current]);
    setDraftName("");
    setModal(false);
    setActive("Campaigns");
    notify("Campaign draft created. No messages were sent.");
  }

  const go = (label: string) => { setActive(label); setMobileNav(false); };

  return (
    <div className="app-shell">
      {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={mobileNav ? "sidebar sidebar-open" : "sidebar"}>
        <div className="brand-lockup">
          <div className="brand-mark">GF</div>
          <div className="brand-copy"><strong>GOLD FITNESS</strong><span>WHATSAPP SENDER</span></div>
          <button className="icon-button sidebar-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18}/></button>
        </div>
        <div className="workspace-pill"><span className="online-dot"/> Owner workspace <ChevronDown size={14}/></div>
        <nav className="side-nav">
          {navGroups.map(group => <div className="nav-group" key={group.title}>
            <div className="nav-caption">{group.title}</div>
            {group.items.map(item => {
              const Icon = item.icon;
              return <button key={item.label} className={active === item.label ? "nav-item active" : "nav-item"} onClick={() => go(item.label)}>
                <Icon size={17}/><span>{item.label}</span>{item.badge && <em>{item.badge}</em>}
              </button>;
            })}
          </div>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><LifeBuoy size={17}/></div><div><b>Need a hand?</b><span>View setup checklist</span></div><ArrowUpRight size={15}/></div>
          <div className="profile-row"><div className="profile-avatar">GF</div><div className="profile-copy"><b>GFK Owner</b><span>Administrator</span></div><MoreHorizontal size={18}/></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">GFK WORKSPACE <span>/</span> <b>{active.toUpperCase()}</b></div></div>
          <div className="top-actions"><div className="connection-state"><span className="offline-dot"/> Meta not connected</div><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><div className="top-avatar">GF</div></div>
        </header>

        <div className="page-content">
          {active === "Overview" && <Overview campaigns={campaigns} onCreate={() => setModal(true)} onNavigate={go}/>}
          {active === "Campaigns" && <Campaigns campaigns={filteredCampaigns} query={query} setQuery={setQuery} onCreate={() => setModal(true)} onOpen={name => notify(name + " details will open when the campaign module is connected.")}/>}
          {active === "Contacts & Audience" && <Contacts onNotify={notify}/>}
          {active === "Message Builder" && <MessageBuilder onNotify={notify}/>}
          {active === "Templates" && <Templates onNotify={notify}/>}
          {active === "Scheduled" && <Scheduled campaigns={campaigns.filter(c => c.status === "Scheduled")}/>}
          {active === "Sending Queue" && <Queue/>}
          {active === "Inbox & Replies" && <Inbox/>}
          {active === "Analytics" && <Analytics/>}
          {active === "Message History" && <History/>}
          {active === "Consent Manager" && <Consent/>}
          {active === "Suppression List" && <Suppression/>}
          {active === "Team & Permissions" && <Team/>}
          {active === "Meta API Connection" && <Connection/>}
          {active === "Settings" && <SettingsPage/>}
          <footer className="page-footer"><span>GFK WhatsApp Sender <b>V1</b></span><span>Private owner workspace · Asia/Kolkata</span></footer>
        </div>
      </main>

      {modal && <div className="modal-backdrop" onMouseDown={() => setModal(false)}><section className="modal-card" onMouseDown={e => e.stopPropagation()}>
        <div className="modal-heading"><div><div className="eyebrow">CAMPAIGN WORKFLOW</div><h2>Create campaign</h2><p>Set up a draft before audience validation and review.</p></div><button className="icon-button" onClick={() => setModal(false)} aria-label="Close"><X size={19}/></button></div>
        <label className="form-label">Campaign name</label><input className="form-control" value={draftName} onChange={e => setDraftName(e.target.value)} placeholder="e.g. January membership offer"/>
        <div className="form-grid"><div><label className="form-label">Audience</label><select className="form-control" value={draftAudience} onChange={e => setDraftAudience(e.target.value)}><option>Active members</option><option>Expiring members</option><option>Expired members</option><option>Birthday members</option><option>Custom audience</option></select></div><div><label className="form-label">Message type</label><select className="form-control" value={draftType} onChange={e => setDraftType(e.target.value)}><option>Approved template</option><option>Text / service message</option><option>Image template</option><option>Video template</option><option>Document template</option></select></div></div>
        <label className="form-label">Language</label><select className="form-control" value={draftLanguage} onChange={e => setDraftLanguage(e.target.value)}><option>English</option><option>Kannada</option><option>Kannada + English</option></select>
        <div className="info-callout"><ShieldCheck size={17}/><span>Saving creates a draft only. Contacts, consent and Meta template approval will be validated before launch.</span></div>
        <div className="modal-actions"><button className="button-secondary" onClick={() => setModal(false)}>Cancel</button><button className="button-primary" disabled={!draftName.trim()} onClick={createDraft}><Plus size={16}/> Save draft</button></div>
      </section></div>}
      {toast && <div className="toast"><Check size={16}/>{toast}</div>}
    </div>
  );
}

function PageHeading({eyebrow, title, description, action}: {eyebrow?:string; title:string; description:string; action?:ReactNode}) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
function Button({children,onClick,secondary=false}: {children:ReactNode;onClick?:()=>void;secondary?:boolean}) {
  return <button className={secondary?"button-secondary":"button-primary"} onClick={onClick}>{children}</button>;
}
function StatCard({label,value,change,icon,subtle}: {label:string;value:string;change:string;icon:ReactNode;subtle?:boolean}) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><strong>{value}</strong><small className={subtle?"muted":"stat-note"}>{change}</small></div>;
}
function Overview({campaigns,onCreate,onNavigate}: {campaigns:Campaign[];onCreate:()=>void;onNavigate:(s:string)=>void}) {
  return <>
    <PageHeading eyebrow="GOLD FITNESS KENGERI" title="Campaign overview" description="Plan, manage and measure your WhatsApp communication." action={<Button onClick={onCreate}><Plus size={16}/> New campaign</Button>}/>
    <section className="hero-banner"><div className="hero-content"><div className="hero-kicker"><Sparkles size={14}/> YOUR BUSINESS MESSAGING HUB</div><h2>Keep your members<br/>connected and motivated.</h2><p>Build compliant campaigns with verified contacts, approved templates and clear delivery tracking.</p><Button onClick={onCreate}>Create your first campaign <ArrowUpRight size={16}/></Button></div><div className="hero-art"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-bubble"><MessageCircle size={48}/><span className="bubble-check"><CheckCheck size={16}/></span></div><div className="hero-spark spark-a">✦</div><div className="hero-spark spark-b">✧</div></div></section>
    <div className="section-title-row"><div><h2>Workspace snapshot</h2><p>Live metrics appear after the Meta connection and webhook setup.</p></div><span className="demo-chip">PRE-INTEGRATION</span></div>
    <div className="stats-grid"><StatCard label="Contacts" value="Not connected" change="Import is not enabled yet" icon={<Users size={18}/>} subtle/><StatCard label="Campaigns" value={String(campaigns.length)} change="Drafts in this preview" icon={<Send size={18}/>} /><StatCard label="Messages delivered" value="—" change="Waiting for webhook events" icon={<CheckCheck size={18}/>} subtle/><StatCard label="Template health" value="Not synced" change="Connect Meta to check approvals" icon={<FileText size={18}/>} subtle/></div>
    <div className="content-grid"><section className="surface-card"><div className="card-heading"><div><h3>Recent campaigns</h3><p>Continue working on your latest drafts.</p></div><button className="text-button" onClick={() => onNavigate("Campaigns")}>View all <ArrowUpRight size={14}/></button></div><CampaignTable campaigns={campaigns.slice(0,3)}/></section><section className="surface-card setup-card"><div className="card-heading"><div><h3>Launch checklist</h3><p>Complete these steps before live sending.</p></div><span className="checklist-count">0 / 5</span></div><ChecklistItem title="Confirm Meta sender number" desc="Choose the registered GFK number" done={false}/><ChecklistItem title="Connect isolated database" desc="Keep GFK Command untouched" done={false}/><ChecklistItem title="Sync approved templates" desc="Verify language and category" done={false}/><ChecklistItem title="Import opted-in contacts" desc="Record consent evidence" done={false}/><ChecklistItem title="Verify webhook delivery" desc="Test sent, delivered and read events" done={false}/></section></div>
  </>;
}
function ChecklistItem({title,desc,done}: {title:string;desc:string;done:boolean}) { return <div className="checklist-item"><span className={done?"check-circle done":"check-circle"}>{done&&<Check size={12}/>}</span><div><b>{title}</b><small>{desc}</small></div></div>; }
function CampaignTable({campaigns}: {campaigns:Campaign[]}) {
  return <div className="table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>TYPE</th><th>STATUS</th><th>UPDATED</th></tr></thead><tbody>{campaigns.map(c=><tr key={c.id}><td><div className="table-name"><span className="table-icon"><MessageCircle size={15}/></span><b>{c.name}</b></div></td><td>{c.type}</td><td><Status status={c.status}/></td><td>{c.updated}</td></tr>)}</tbody></table></div>;
}
function Status({status}: {status:CampaignStatus}) { return <span className={"status status-"+status.toLowerCase()}><i/>{status}</span>; }
function Campaigns({campaigns,query,setQuery,onCreate,onOpen}: {campaigns:Campaign[];query:string;setQuery:(s:string)=>void;onCreate:()=>void;onOpen:(s:string)=>void}) {
  return <><PageHeading eyebrow="OUTBOUND MESSAGING" title="Campaigns" description="Create, review and manage your WhatsApp campaigns." action={<Button onClick={onCreate}><Plus size={16}/> New campaign</Button>}/><section className="surface-card"><div className="toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search campaigns"/></div><button className="button-secondary"><Filter size={15}/> Filters</button></div><CampaignTable campaigns={campaigns}/>{campaigns.length===0&&<div className="empty-state">No campaigns match your search.</div>}</section></>;
}
function Contacts({onNotify}: {onNotify:(s:string)=>void}) {
  return <><PageHeading eyebrow="AUDIENCE MANAGEMENT" title="Contacts & audience" description="Manage member contacts, imports, segments and eligibility." action={<Button onClick={() => onNotify("Contact import will be enabled after backend setup.")}><ArrowDownToLine size={16}/> Import contacts</Button>}/><div className="stats-grid"><StatCard label="Total contacts" value="Not connected" change="Database connection pending" icon={<Users size={18}/>} subtle/><StatCard label="Verified opt-ins" value="—" change="Requires consent records" icon={<ShieldCheck size={18}/>} subtle/><StatCard label="Invalid numbers" value="—" change="Validation not run" icon={<Ban size={18}/>} subtle/><StatCard label="Audience segments" value="5 planned" change="Active, expiring, expired, birthday, custom" icon={<UsersRound size={18}/>} subtle/></div><section className="surface-card"><div className="card-heading"><div><h3>Contact import</h3><p>Prepare a clean, consent-aware audience file.</p></div><span className="demo-chip">BACKEND PENDING</span></div><div className="upload-panel"><div className="upload-icon"><FileSpreadsheet size={25}/></div><h3>Import member contacts</h3><p>CSV or Excel with name, phone number, member status, language and consent evidence.</p><Button secondary onClick={() => onNotify("Import is disabled in the frontend preview.")}>Choose file <ArrowUpRight size={14}/></Button><small>Files are not uploaded in this preview.</small></div><div className="info-callout"><ShieldCheck size={17}/><span>Imported contacts are not automatically opted in. Only verified WhatsApp opt-ins can enter eligible campaign audiences.</span></div></section></>;
}
function MessageBuilder({onNotify}: {onNotify:(s:string)=>void}) {
  const [message,setMessage]=useState("Hi {{name}}! 👋\n\nWarm wishes from GOLD FITNESS KENGERI.\n\nStay fit. Stay strong! 💪");
  return <><PageHeading eyebrow="CONTENT STUDIO" title="Message builder" description="Compose and preview messages using approved WhatsApp formats."/><div className="content-grid builder-grid"><section className="surface-card"><div className="card-heading"><div><h3>Message content</h3><p>Choose a template or compose within an eligible service window.</p></div><span className="demo-chip">DRAFT PREVIEW</span></div><label className="form-label">Message format</label><select className="form-control"><option>Approved template</option><option>Text · customer service window</option><option>Image template</option><option>Video template</option><option>Document template</option></select><label className="form-label">Template</label><select className="form-control"><option>Select an approved template after Meta sync</option><option disabled>gfk_birthday_wish · sync required</option></select><label className="form-label">Message body preview</label><textarea className="form-control message-area" value={message} onChange={e=>setMessage(e.target.value)}/><div className="variable-row"><span>Insert variable</span>{["{{name}}","{{package}}","{{expiry_date}}"].map(v=><button key={v} className="variable-chip" onClick={()=>setMessage(m=>m+" "+v)}>{v}</button>)}</div><div className="info-callout"><LockKeyhole size={16}/><span>Template structure and variables will be validated against Meta before a campaign can launch.</span></div><Button onClick={() => onNotify("Preview saved locally. No message was sent.")}>Save message draft</Button></section><section className="surface-card preview-card"><div className="card-heading"><div><h3>WhatsApp preview</h3><p>Example layout only.</p></div><span className="preview-label">PREVIEW</span></div><div className="phone-frame"><div className="phone-top"><div className="phone-avatar">GF</div><div><b>GOLD FITNESS KENGERI</b><small>Business account · preview</small></div></div><div className="chat-background"><div className="chat-bubble">{message}<small>5:42 PM <CheckCheck size={12}/></small></div></div><div className="phone-bottom">Message preview · not connected</div></div></section></div></>;
}
function Templates({onNotify}: {onNotify:(s:string)=>void}) {
  const templates=[["gfk_birthday_wish","MARKETING","Birthday wishes","en"],["gfk_festival_greeting","MARKETING","Festival greeting","en"],["gfk_daily_motivation","MARKETING","Daily motivation","en"],["gfk_weekly_motivation","MARKETING","Weekly motivation","en"],["gfk_gym_closure_notice","UTILITY","Gym closure notice","en"],["gfk_revised_hours_notice","UTILITY","Revised hours notice","en"],["gfk_requested_gym_details","UTILITY","Requested gym details","en"]];
  return <><PageHeading eyebrow="META TEMPLATE LIBRARY" title="Templates" description="Synchronize approved WhatsApp templates and their language variants." action={<Button onClick={() => onNotify("Template sync requires a configured Meta API connection.")}><Zap size={16}/> Sync from Meta</Button>}/><div className="info-callout"><CircleHelp size={17}/><span>Template approval and quality status are not assumed from previous records. The live status will be checked with Meta.</span></div><section className="template-grid">{templates.map(([name,type,title,lang])=><article className="template-card" key={name}><div className="template-card-top"><span className={type==="UTILITY"?"template-type utility":"template-type marketing"}>{type}</span><span className="not-synced">Not synced</span></div><h3>{title}</h3><code>{name}</code><div className="template-card-foot"><span>Language: {lang.toUpperCase()}</span><button className="text-button" onClick={() => onNotify(name+" requires live Meta synchronization.")}>Details <ArrowUpRight size={13}/></button></div></article>)}</section></>;
}
function Scheduled({campaigns}: {campaigns:Campaign[]}) { return <><PageHeading eyebrow="DELIVERY PLANNER" title="Scheduled campaigns" description="Review campaigns planned for future delivery."/><section className="surface-card">{campaigns.length?<CampaignTable campaigns={campaigns}/>:<div className="empty-state"><CalendarClock size={27}/><b>No scheduled campaigns</b><span>Scheduled campaigns will appear here after creation.</span></div>}</section></>; }
function Queue() { return <><PageHeading eyebrow="MESSAGE PROCESSING" title="Sending queue" description="Monitor pending jobs, active workers and retry states."/><div className="stats-grid"><StatCard label="Pending" value="—" change="Queue not connected" icon={<Clock3 size={18}/>} subtle/><StatCard label="Processing" value="—" change="Worker not connected" icon={<Activity size={18}/>} subtle/><StatCard label="Retry waiting" value="—" change="No live job data" icon={<Zap size={18}/>} subtle/><StatCard label="Dead letter" value="—" change="No live job data" icon={<Ban size={18}/>} subtle/></div><section className="surface-card"><div className="empty-state"><ListFilter size={28}/><b>Queue is not connected</b><span>Queue jobs will appear after the backend worker is deployed.</span></div></section></>; }
function Inbox() { return <><PageHeading eyebrow="CUSTOMER CONVERSATIONS" title="Inbox & replies" description="A unified view of incoming WhatsApp conversations."/><section className="surface-card"><div className="empty-state"><MessageCircle size={28}/><b>Inbox connection pending</b><span>Incoming messages will appear after webhook and conversation storage are configured.</span></div></section></>; }
function Analytics() { return <><PageHeading eyebrow="PERFORMANCE" title="Analytics" description="Understand campaign delivery, reading and engagement."/><div className="stats-grid"><StatCard label="Accepted by Meta" value="—" change="Awaiting API events" icon={<Send size={18}/>} subtle/><StatCard label="Delivered" value="—" change="Awaiting delivery webhooks" icon={<CheckCheck size={18}/>} subtle/><StatCard label="Read" value="—" change="Awaiting read webhooks" icon={<Activity size={18}/>} subtle/><StatCard label="Failed" value="—" change="Awaiting failure webhooks" icon={<Ban size={18}/>} subtle/></div><section className="surface-card"><div className="empty-state"><Activity size={28}/><b>No live analytics yet</b><span>Metrics will be calculated from unique Meta message IDs and webhook events.</span></div></section></>; }
function History() { return <><PageHeading eyebrow="AUDITABLE MESSAGE RECORDS" title="Message history" description="Search outbound messages and their provider delivery status."/><section className="surface-card"><div className="empty-state"><Clock3 size={28}/><b>No message records</b><span>Message history will populate after the first approved campaign is sent.</span></div></section></>; }
function Consent() { return <><PageHeading eyebrow="PRIVACY & PERMISSION" title="Consent manager" description="Track opt-in evidence, channel preferences and opt-out requests."/><div className="stats-grid"><StatCard label="Verified opt-ins" value="—" change="Requires consent import" icon={<ShieldCheck size={18}/>} subtle/><StatCard label="Unknown consent" value="—" change="Excluded from campaigns" icon={<CircleHelp size={18}/>} subtle/><StatCard label="Opt-outs" value="—" change="Suppression enforced" icon={<Ban size={18}/>} subtle/><StatCard label="Consent records" value="—" change="Audit history pending" icon={<FileText size={18}/>} subtle/></div><section className="surface-card"><div className="info-callout"><ShieldCheck size={18}/><span>Consent is stored with its source, timestamp and evidence reference. A contact import alone never grants messaging permission.</span></div></section></>; }
function Suppression() { return <><PageHeading eyebrow="DO NOT MESSAGE" title="Suppression list" description="Contacts who opted out or must not receive further messages."/><section className="surface-card"><div className="empty-state"><Ban size={28}/><b>Suppression database pending</b><span>Opt-out requests will be added here and checked before every send.</span></div></section></>; }
function Team() { return <><PageHeading eyebrow="ACCESS CONTROL" title="Team & permissions" description="Control who can view contacts, create campaigns and launch sends."/><section className="surface-card"><div className="role-row"><div className="role-icon"><ShieldCheck size={18}/></div><div><b>Owner</b><small>Full configuration and campaign approval</small></div><span className="role-count">1 role</span></div><div className="role-row"><div className="role-icon"><Users size={18}/></div><div><b>Admin / Marketing / Viewer</b><small>Granular permissions will be configured in the backend.</small></div><span className="not-synced">Not configured</span></div></section></>; }
function Connection() { return <><PageHeading eyebrow="OFFICIAL WHATSAPP PLATFORM" title="Meta API connection" description="Connect the selected GFK WhatsApp Business Platform sender."/><section className="surface-card connection-card"><div className="connection-hero-icon"><MessageCircle size={30}/></div><div><h3>WhatsApp Cloud API</h3><p>Official Meta messaging integration</p></div><span className="status status-draft"><i/> Not connected</span><div className="connection-divider"/><div className="connection-detail"><span>Business account</span><b>Awaiting verified selection</b></div><div className="connection-detail"><span>Phone number ID</span><b>Not configured</b></div><div className="connection-detail"><span>Webhook verification</span><b>Pending</b></div><div className="info-callout"><LockKeyhole size={17}/><span>Credentials must be stored in Render server secrets. Never paste access tokens into this page or commit them to GitHub.</span></div></section></>; }
function SettingsPage() { return <><PageHeading eyebrow="WORKSPACE CONFIGURATION" title="Settings" description="Manage business profile, language, timezone and platform preferences."/><section className="surface-card settings-list"><div className="setting-line"><div><b>Business name</b><small>Displayed in campaign previews</small></div><strong>GOLD FITNESS KENGERI</strong></div><div className="setting-line"><div><b>Timezone</b><small>Campaign scheduling timezone</small></div><strong>Asia/Kolkata (IST)</strong></div><div className="setting-line"><div><b>Default languages</b><small>Available content languages</small></div><strong>Kannada · English</strong></div><div className="setting-line"><div><b>Data isolation</b><small>Member system protection</small></div><span className="secure-label"><ShieldCheck size={14}/> Separate module required</span></div><div className="setting-line"><div><b>Live sending</b><small>Cloud API and consent validation</small></div><span className="not-synced">Disabled in preview</span></div></section></>; }
