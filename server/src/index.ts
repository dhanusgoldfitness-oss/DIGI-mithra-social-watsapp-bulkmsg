import {bodyOf,isOptOut,receivedAt} from "./inbound.js";
import {summarize,type RecipientRow} from "./analytics.js";
import {parseDate} from "./dates.js";
import {isAllowedUser,parseAllowed} from "./access.js";
import {gymFields,existingContactUpdates,sortByGymId} from "./gym.js";
import {dueContacts,inSendWindow,istToday,type ContactDates} from "./automation.js";
import {normalizePhone} from "./phone.js";
import {parseTemplates,unsupportedReason} from "./metaTemplates.js";
import {isKnownStatus,overwritable,statusError} from "./status.js";
import "dotenv/config";
import express,{Request,Response,NextFunction} from "express";
import helmet from "helmet";
import cors from "cors";
import multer from "multer";
import crypto from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import * as XLSX from "xlsx";
import {Queue} from "bullmq";
import { Redis as IORedis } from "ioredis";
import {z} from "zod";
import "./worker.js";
import {countBodyParams} from "./template.js";
import {chunks} from "./chunks.js";

const required=["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","WHATSAPP_ACCESS_TOKEN","WHATSAPP_PHONE_NUMBER_ID","WHATSAPP_VERIFY_TOKEN","WHATSAPP_APP_SECRET","REDIS_URL","OWNER_USER_ID"];
for(const key of required) if(!process.env[key]) console.warn(`Missing environment variable: ${key}`);
const app=express();
app.use(helmet());
app.use(cors({origin:(process.env.WEB_ORIGIN??"").split(",").filter(Boolean),credentials:true}));
app.use(express.json({limit:"2mb",verify:(req,_res,buf)=>{(req as any).rawBody=Buffer.from(buf);}}));
const supabase=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const redis=new IORedis(process.env.REDIS_URL!,{maxRetriesPerRequest:null});
const queue=new Queue("gfk-whatsapp-delivery",{connection:redis});
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024,files:1}});
type AuthRequest=Request&{ownerId?:string};

async function auth(req:AuthRequest,res:Response,next:NextFunction){
 const token=req.header("authorization")?.replace(/^Bearer\s+/i,"");
 if(!token)return res.status(401).json({error:"Missing bearer token"});
 const {data,error}=await supabase.auth.getUser(token);
 if(error||!isAllowedUser(data?.user,process.env.OWNER_USER_ID,parseAllowed(process.env.ALLOWED_EMAILS)))return res.status(403).json({error:"Owner access required"});
 req.ownerId=process.env.OWNER_USER_ID;next();
}
const phone=(v:unknown)=>String(v??"").replace(/[\s()-]/g,"");
const contactSchema=z.object({name:z.string().trim().max(120).optional().default(""),phone:z.string().min(8).max(20),language:z.enum(["en","kn"]).optional().default("en"),opt_in:z.boolean(),consent_source:z.string().trim().min(3).max(200),consent_at:z.string().datetime()});
app.get("/health",(_req,res)=>res.json({ok:true,service:"gfk-whatsapp-sender-api",mode:"isolated"}));
app.get("/api/me",auth,(req:AuthRequest,res)=>res.json({owner_id:req.ownerId,role:"owner"}));
app.get("/api/templates",auth,async(_req:AuthRequest,res)=>{
 const wabaId=process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,token=process.env.WHATSAPP_ACCESS_TOKEN;
 if(!wabaId||!token)return res.status(503).json({error:"Template list is not configured. Set WHATSAPP_BUSINESS_ACCOUNT_ID and WHATSAPP_ACCESS_TOKEN."});
 try{
  const all:any[]=[];let url:string|null=`https://graph.facebook.com/${process.env.META_GRAPH_VERSION??"v23.0"}/${wabaId}/message_templates?status=APPROVED&limit=100&fields=name,status,language,category,components`;
  for(let i=0;url&&i<5;i++){
   const r=await fetch(url,{headers:{authorization:`Bearer ${token}`}});const j:any=await r.json();
   if(!r.ok)return res.status(502).json({error:"Could not load templates from WhatsApp",detail:j?.error?.message});
   all.push(...(j.data??[]));url=j.paging?.next??null;
  }
  res.json(parseTemplates(all).map(t=>({...t,unsupported:unsupportedReason(t)})));
 }catch(e:any){res.status(502).json({error:"Could not reach WhatsApp",detail:e.message});}
});
/** Numbers on the WhatsApp Business account the owner can send from. The default comes from the server settings. */
/** TIER_250 / TIER_1K / TIER_10K / TIER_100K / TIER_UNLIMITED -> people per rolling 24 hours (null = unknown or unlimited). */
const tierLimit=(t:unknown):number|null=>{const m=/^TIER_(\d+)(K)?$/.exec(String(t??""));return m?Number(m[1])*(m[2]?1000:1):null;};
async function listSenders():Promise<{id:string;display:string;name:string|null;quality:string|null;verified:boolean;daily_limit:number|null}[]|null>{
 const wabaId=process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,token=process.env.WHATSAPP_ACCESS_TOKEN;
 if(!wabaId||!token)return null;
 const r=await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION??"v23.0"}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier&limit=50`,{headers:{authorization:`Bearer ${token}`}});
 const j:any=await r.json();if(!r.ok)throw new Error(j?.error?.message??"WhatsApp error");
 return (j.data??[]).map((n:any)=>({id:String(n.id),display:n.display_phone_number,name:n.verified_name??null,quality:n.quality_rating??null,verified:n.code_verification_status==="VERIFIED",daily_limit:tierLimit(n.messaging_limit_tier)}));
}
/** Returns the id to store, or null for the default number. Throws a message if the number is not on this account. */
async function resolveSender(id:string|undefined):Promise<string|null>{
 const def=process.env.WHATSAPP_PHONE_NUMBER_ID;
 if(!id||id===def)return null;
 if(process.env.DRY_RUN!=="true"||process.env.WHATSAPP_BUSINESS_ACCOUNT_ID){const list=await listSenders();if(!list?.some(n=>n.id===id))throw new Error("That WhatsApp number is not on your business account");}
 return id;
}
app.get("/api/senders",auth,async(_req:AuthRequest,res)=>{
 const def=process.env.WHATSAPP_PHONE_NUMBER_ID??null;
 try{const list=await listSenders();res.json({default_id:def,data:list??[]});}
 catch(e:any){res.status(502).json({error:"Could not load your WhatsApp numbers",detail:e.message});}
});
/* ---- WhatsApp numbers: list, add (SMS/voice code), register, remove. Calls Meta's official Cloud API only. ---- */
const gv=()=>process.env.META_GRAPH_VERSION??"v23.0";
async function graphPost(path:string,body:Record<string,unknown>){
 const r=await fetch(`https://graph.facebook.com/${gv()}/${path}`,{method:"POST",headers:{authorization:`Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,"content-type":"application/json"},body:JSON.stringify(body)});
 const j:any=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j?.error?.error_user_msg??j?.error?.message??`WhatsApp error ${r.status}`);
 return j;
}
app.get("/api/numbers",auth,async(_req:AuthRequest,res)=>{
 const wabaId=process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,token=process.env.WHATSAPP_ACCESS_TOKEN;
 if(!wabaId||!token)return res.status(503).json({error:"Set WHATSAPP_BUSINESS_ACCOUNT_ID and WHATSAPP_ACCESS_TOKEN first."});
 try{
  const r=await fetch(`https://graph.facebook.com/${gv()}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,name_status,status,messaging_limit_tier&limit=50`,{headers:{authorization:`Bearer ${token}`}});
  const j:any=await r.json();if(!r.ok)return res.status(502).json({error:"Could not load numbers",detail:j?.error?.message});
  res.json({default_id:process.env.WHATSAPP_PHONE_NUMBER_ID??null,data:(j.data??[]).map((n:any)=>({id:String(n.id),display:n.display_phone_number,name:n.verified_name??null,quality:n.quality_rating??null,verified:n.code_verification_status==="VERIFIED",status:n.status??null,name_status:n.name_status??null,limit:n.messaging_limit_tier??null}))});
 }catch(e:any){res.status(502).json({error:"Could not reach WhatsApp",detail:e.message});}
});
const numIdSchema=z.object({id:z.string().regex(/^\d{5,30}$/)});
app.post("/api/numbers/add",auth,async(req:AuthRequest,res)=>{
 const p=z.object({country_code:z.string().regex(/^\d{1,4}$/),phone:z.string().regex(/^\d{6,14}$/),name:z.string().trim().min(3).max(60)}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Enter the country code, the number (digits only) and the business name shown on WhatsApp"});
 if(!process.env.WHATSAPP_BUSINESS_ACCOUNT_ID||!process.env.WHATSAPP_ACCESS_TOKEN)return res.status(503).json({error:"WhatsApp is not configured"});
 try{const j=await graphPost(`${process.env.WHATSAPP_BUSINESS_ACCOUNT_ID}/phone_numbers`,{cc:p.data.country_code,phone_number:p.data.phone,verified_name:p.data.name});res.status(201).json({id:String(j.id)});}
 catch(e:any){res.status(400).json({error:e.message});}
});
app.post("/api/numbers/request-code",auth,async(req:AuthRequest,res)=>{
 const p=numIdSchema.extend({method:z.enum(["SMS","VOICE"])}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid request"});
 try{await graphPost(`${p.data.id}/request_code`,{code_method:p.data.method,language:"en_US"});res.json({sent:true});}catch(e:any){res.status(400).json({error:e.message});}
});
app.post("/api/numbers/verify",auth,async(req:AuthRequest,res)=>{
 const p=numIdSchema.extend({code:z.string().regex(/^\d{6}$/)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Enter the 6-digit code"});
 try{await graphPost(`${p.data.id}/verify_code`,{code:p.data.code});res.json({verified:true});}catch(e:any){res.status(400).json({error:e.message});}
});
app.post("/api/numbers/register",auth,async(req:AuthRequest,res)=>{
 const p=numIdSchema.extend({pin:z.string().regex(/^\d{6}$/)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Choose a 6-digit PIN"});
 try{await graphPost(`${p.data.id}/register`,{messaging_product:"whatsapp",pin:p.data.pin});res.json({registered:true});}catch(e:any){res.status(400).json({error:e.message});}
});
app.post("/api/numbers/remove",auth,async(req:AuthRequest,res)=>{
 const p=numIdSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid request"});
 if(p.data.id===process.env.WHATSAPP_PHONE_NUMBER_ID)return res.status(400).json({error:"This is the default sending number set in the server. It cannot be removed here."});
 const used=await supabase.from("gfk_campaigns").select("id",{count:"exact",head:true}).eq("owner_id",req.ownerId!).eq("sender_phone_number_id",p.data.id).in("status",["ready","scheduled","processing"]);
 if((used.count??0)>0)return res.status(409).json({error:"A campaign that is waiting or sending uses this number. Wait for it to finish first."});
 try{await graphPost(`${p.data.id}/deregister`,{});res.json({removed:true});}catch(e:any){res.status(400).json({error:e.message});}
});
const addContactSchema=z.object({name:z.string().trim().max(120).optional().default(""),phone:z.string().min(5).max(30),language:z.enum(["en","kn"]).optional().default("en"),opt_in:z.literal(true,{error:"Opt-in must be confirmed"}),consent_source:z.string().trim().min(3).max(200),gym_member_id:z.string().trim().max(40).optional(),plan_name:z.string().trim().max(120).optional()});
app.post("/api/contacts",auth,async(req:AuthRequest,res)=>{
 const p=addContactSchema.safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Name a consent source and confirm opt-in",details:p.error.flatten()});
 const ph=normalizePhone(p.data.phone);
 if(!ph)return res.status(400).json({error:"That doesn't look like a valid phone number"});
 const {data:sup}=await supabase.from("gfk_suppression_list").select("id").eq("owner_id",req.ownerId!).in("phone_e164",[ph,"+"+ph]).limit(1);
 if(sup?.length)return res.status(409).json({error:"This number opted out (STOP) and can't be added again"});
 const {data,error}=await supabase.from("gfk_contacts").insert({owner_id:req.ownerId,display_name:p.data.name,phone_e164:ph,language:p.data.language,whatsapp_opt_in:true,consent_source:p.data.consent_source,consent_at:new Date().toISOString(),...(p.data.gym_member_id?{gym_member_id:p.data.gym_member_id}:{}),...(p.data.plan_name?{plan_name:p.data.plan_name}:{})}).select("*").single();
 if(error)return res.status(error.code==="23505"?409:500).json({error:error.code==="23505"?"This number is already in your contacts":error.message});
 res.status(201).json(data);
});
const optText=(max:number)=>z.union([z.string().trim().max(max),z.null()]).optional();
const optDate=z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.literal(""),z.null()]).optional();
const optMoney=z.union([z.number().min(0).max(10000000),z.null()]).optional();
/* Edit a contact's details. The phone number and consent cannot be changed here; opting someone out can. */
app.post("/api/contacts/update",auth,async(req:AuthRequest,res)=>{
 const p=z.object({id:z.string().uuid(),display_name:optText(120),language:z.enum(["en","kn"]).optional(),gym_member_id:optText(40),plan_name:optText(120),plan_amount:optMoney,paid_amount:optMoney,pending_amount:optMoney,purchase_date:optDate,birth_date:optDate,membership_expires_on:optDate,opt_out:z.literal(true).optional()}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Check the fields (dates as YYYY-MM-DD, amounts as numbers)",details:p.error.flatten()});
 const {id,opt_out,...f}=p.data;
 const patch:Record<string,unknown>={};
 for(const [k,v] of Object.entries(f)){if(v===undefined)continue;patch[k]=(v===""||v===null)?null:v;}
 if("display_name" in patch&&patch.display_name===null)patch.display_name="";
 const {data:cur,error:ge}=await supabase.from("gfk_contacts").select("id,phone_e164").eq("owner_id",req.ownerId!).eq("id",id).maybeSingle();
 if(ge)return res.status(500).json({error:ge.message});if(!cur)return res.status(404).json({error:"Contact not found"});
 if(opt_out){
  patch.whatsapp_opt_in=false;patch.opted_out_at=new Date().toISOString();
  await supabase.from("gfk_suppression_list").upsert({owner_id:req.ownerId!,phone_e164:String(cur.phone_e164).replace(/^\+/,""),reason:"owner_marked_opt_out"},{onConflict:"owner_id,phone_e164"});
 }
 if(!Object.keys(patch).length)return res.status(400).json({error:"Nothing to change"});
 patch.updated_at=new Date().toISOString();
 const {data,error}=await supabase.from("gfk_contacts").update(patch).eq("owner_id",req.ownerId!).eq("id",id).select("*").single();
 if(error)return res.status(500).json({error:error.message});res.json(data);
});
app.post("/api/contacts/delete",auth,async(req:AuthRequest,res)=>{
 const p=z.object({ids:z.array(z.string().uuid()).min(1).max(500)}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Choose 1 to 500 contacts"});
 let deleted=0;
 for(const part of chunks(p.data.ids)){
  const {data,error}=await supabase.from("gfk_contacts").delete().eq("owner_id",req.ownerId!).in("id",part).select("id");
  if(error)return res.status(500).json({error:error.message,deleted});
  deleted+=(data??[]).length;
 }
 res.json({deleted});
});
app.get("/api/suppression",auth,async(req:AuthRequest,res)=>{
 const {data,error}=await supabase.from("gfk_suppression_list").select("id,phone_e164,reason,created_at").eq("owner_id",req.ownerId!).order("created_at",{ascending:false}).limit(500);
 if(error)return res.status(500).json({error:error.message});res.json(data);
});
app.get("/api/deliveries",auth,async(req:AuthRequest,res)=>{
 const limit=Math.min(200,Math.max(1,Number(req.query.limit??100))),page=Math.max(0,Number(req.query.page??0));
 let q=supabase.from("gfk_campaign_recipients").select("id,status,provider_message_id,error_code,error_message,updated_at,campaign_id,gfk_contacts(display_name,phone_e164),gfk_campaigns(name)",{count:"exact"}).eq("owner_id",req.ownerId!).order("updated_at",{ascending:false}).range(page*limit,page*limit+limit-1);
 if(typeof req.query.campaign_id==="string"&&req.query.campaign_id)q=q.eq("campaign_id",req.query.campaign_id);
 if(typeof req.query.status==="string"&&req.query.status)q=q.eq("status",req.query.status);
 const {data,error,count}=await q;
 if(error)return res.status(500).json({error:error.message});res.json({data,total:count,page,limit});
});
app.get("/api/system",auth,async(req:AuthRequest,res)=>{
 const out:any={checked_at:new Date().toISOString(),dry_run:process.env.DRY_RUN==="true",graph_version:process.env.META_GRAPH_VERSION??"v23.0",sender_phone_number_id:process.env.WHATSAPP_PHONE_NUMBER_ID??null,
  config:{access_token:!!process.env.WHATSAPP_ACCESS_TOKEN,app_secret:!!process.env.WHATSAPP_APP_SECRET,verify_token:!!process.env.WHATSAPP_VERIFY_TOKEN,business_account_id:!!process.env.WHATSAPP_BUSINESS_ACCOUNT_ID}};
 const t0=Date.now();
 try{const {error}=await supabase.from("gfk_contacts").select("id",{head:true,count:"exact"}).eq("owner_id",req.ownerId!).limit(1);out.database={ok:!error,ms:Date.now()-t0,error:error?.message};}catch(e:any){out.database={ok:false,error:e.message};}
 const t1=Date.now();
 try{await redis.ping();out.redis={ok:true,ms:Date.now()-t1};}catch(e:any){out.redis={ok:false,error:e.message};}
 try{out.queue={ok:true,counts:await queue.getJobCounts("waiting","active","delayed","failed","completed")};}catch(e:any){out.queue={ok:false,error:e.message};}
 try{const ws=await queue.getWorkers();out.worker={ok:ws.length>0,count:ws.length};}catch(e:any){out.worker={ok:null,error:"Could not read workers"};}
 try{const [{data:ev},{data:inb}]=await Promise.all([supabase.from("gfk_webhook_events").select("event_type,received_at").order("received_at",{ascending:false}).limit(1),supabase.from("gfk_inbound_messages").select("received_at").eq("owner_id",req.ownerId!).order("received_at",{ascending:false}).limit(1)]);const a=ev?.[0]??null,b=inb?.[0]?{event_type:"reply",received_at:inb[0].received_at}:null;out.last_webhook=a&&b?(a.received_at>=b.received_at?a:b):(a??b);}catch{out.last_webhook=null;}
 res.json(out);
});
app.get("/api/inbound",auth,async(req:AuthRequest,res)=>{
 const limit=Math.min(200,Math.max(1,Number(req.query.limit??100))),page=Math.max(0,Number(req.query.page??0));
 let q=supabase.from("gfk_inbound_messages").select("id,from_phone,profile_name,msg_type,body,is_opt_out,reviewed,received_at,gfk_contacts(display_name)",{count:"exact"}).eq("owner_id",req.ownerId!).order("received_at",{ascending:false}).range(page*limit,page*limit+limit-1);
 if(req.query.filter==="optout")q=q.eq("is_opt_out",true);
 if(req.query.filter==="unreviewed")q=q.eq("reviewed",false);
 const {data,error,count}=await q;
 if(error)return res.status(500).json({error:error.message});
 const {count:unreviewed}=await supabase.from("gfk_inbound_messages").select("id",{count:"exact",head:true}).eq("owner_id",req.ownerId!).eq("reviewed",false);
 res.json({data,total:count,unreviewed:unreviewed??0,page,limit});
});
app.post("/api/inbound/review",auth,async(req:AuthRequest,res)=>{
 const p=z.object({ids:z.array(z.string().uuid()).min(1).max(500),reviewed:z.boolean().default(true)}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Choose 1 to 500 messages"});
 const {data,error}=await supabase.from("gfk_inbound_messages").update({reviewed:p.data.reviewed}).eq("owner_id",req.ownerId!).in("id",p.data.ids).select("id");
 if(error)return res.status(500).json({error:error.message});
 res.json({updated:(data??[]).length});
});
app.get("/api/activity",auth,async(req:AuthRequest,res)=>{
 const o=req.ownerId!;
 const [camps,conts,supp,inb]=await Promise.all([
  supabase.from("gfk_campaigns").select("id,name,status,recipient_count,template_name,created_at").eq("owner_id",o).order("created_at",{ascending:false}).limit(50),
  supabase.from("gfk_contacts").select("id,display_name,phone_e164,consent_source,created_at").eq("owner_id",o).order("created_at",{ascending:false}).limit(50),
  supabase.from("gfk_suppression_list").select("id,phone_e164,reason,created_at").eq("owner_id",o).order("created_at",{ascending:false}).limit(50),
  supabase.from("gfk_inbound_messages").select("id,from_phone,profile_name,body,is_opt_out,received_at").eq("owner_id",o).order("received_at",{ascending:false}).limit(50),
 ]);
 const err=camps.error||conts.error||supp.error||inb.error;
 if(err)return res.status(500).json({error:err.message});
 const ev:{id:string;at:string;kind:string;title:string;detail:string}[]=[];
 for(const c of camps.data??[])ev.push({id:"c"+c.id,at:c.created_at,kind:"campaign",title:`Campaign “${c.name}” created`,detail:`${c.template_name} · ${c.recipient_count??0} recipients · now ${c.status}`});
 for(const c of conts.data??[])ev.push({id:"k"+c.id,at:c.created_at,kind:"contact",title:`Contact added: ${c.display_name||c.phone_e164}`,detail:c.consent_source?`Consent: ${c.consent_source}`:"No consent source recorded"});
 for(const c of supp.data??[])ev.push({id:"s"+c.id,at:c.created_at,kind:"suppression",title:`Number blocked: +${c.phone_e164}`,detail:`Reason: ${c.reason}`});
 for(const m of inb.data??[])ev.push({id:"i"+m.id,at:m.received_at,kind:m.is_opt_out?"optout":"reply",title:m.is_opt_out?`Opt-out request from +${m.from_phone}`:`Reply from ${m.profile_name||"+"+m.from_phone}`,detail:m.body.slice(0,120)});
 ev.sort((a,b)=>b.at.localeCompare(a.at));
 res.json({data:ev.slice(0,150)});
});
app.get("/api/media",auth,async(req:AuthRequest,res)=>{
 const {data,error}=await supabase.from("gfk_campaigns").select("name,media_url,media_type,created_at").eq("owner_id",req.ownerId!).not("media_url","is",null).order("created_at",{ascending:false}).limit(200);
 if(error)return res.status(500).json({error:error.message});
 const seen=new Map<string,{url:string;type:string;uses:number;last_used:string;campaigns:string[]}>();
 for(const r of data??[]){const m=seen.get(r.media_url);if(m){m.uses++;if(m.campaigns.length<3)m.campaigns.push(r.name);}else seen.set(r.media_url,{url:r.media_url,type:r.media_type??"image",uses:1,last_used:r.created_at,campaigns:[r.name]});}
 res.json({data:[...seen.values()]});
});
/* ---------- groups, tags and segments ---------- */
async function allRows<T>(build:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:any}>):Promise<T[]>{
 const out:T[]=[];for(let from=0;from<50000;from+=1000){const {data,error}=await build(from,from+999);if(error)throw new Error(error.message);out.push(...(data??[]));if((data??[]).length<1000)break;}return out;
}
const labelBody=z.object({name:z.string().trim().min(1).max(60),kind:z.enum(["group","tag"])});
app.get("/api/labels",auth,async(req:AuthRequest,res)=>{
 try{
  const {data:labels,error}=await supabase.from("gfk_labels").select("id,name,kind,created_at").eq("owner_id",req.ownerId!).order("name");
  if(error)return res.status(500).json({error:error.message});
  const ids=(labels??[]).map(l=>l.id);const counts:Record<string,number>={};
  if(ids.length){const rows=await allRows<{label_id:string}>((f,t)=>supabase.from("gfk_contact_labels").select("label_id").in("label_id",ids).order("contact_id").range(f,t));rows.forEach(r=>{counts[r.label_id]=(counts[r.label_id]??0)+1;});}
  res.json({data:(labels??[]).map(l=>({...l,count:counts[l.id]??0}))});
 }catch(e:any){res.status(500).json({error:e.message});}
});
app.post("/api/labels",auth,async(req:AuthRequest,res)=>{
 const p=labelBody.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Enter a name up to 60 characters"});
 const {data,error}=await supabase.from("gfk_labels").insert({owner_id:req.ownerId,name:p.data.name,kind:p.data.kind}).select("id,name,kind,created_at").single();
 if(error)return res.status(error.code==="23505"?409:500).json({error:error.code==="23505"?`A ${p.data.kind} named “${p.data.name}” already exists`:error.message});
 res.status(201).json({...data,count:0});
});
app.post("/api/labels/delete",auth,async(req:AuthRequest,res)=>{
 const p=z.object({id:z.string().uuid()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid label"});
 const {error}=await supabase.from("gfk_labels").delete().eq("owner_id",req.ownerId!).eq("id",p.data.id);
 if(error)return res.status(500).json({error:error.message});res.json({deleted:true});
});
app.post("/api/labels/members",auth,async(req:AuthRequest,res)=>{
 const p=z.object({label_id:z.string().uuid(),contact_ids:z.array(z.string().uuid()).min(1).max(500),action:z.enum(["add","remove"])}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:"Choose a label and 1 to 500 contacts"});
 const {data:label}=await supabase.from("gfk_labels").select("id").eq("owner_id",req.ownerId!).eq("id",p.data.label_id).maybeSingle();
 if(!label)return res.status(404).json({error:"Label not found"});
 const mine:{id:string}[]=[];
 for(const part of chunks(p.data.contact_ids)){const {data:m,error:ce}=await supabase.from("gfk_contacts").select("id").eq("owner_id",req.ownerId!).in("id",part);if(ce)return res.status(500).json({error:ce.message});mine.push(...(m??[]));}
 const ids=mine.map(c=>c.id);if(!ids.length)return res.json({changed:0});
 const r=p.data.action==="add"
  ?await supabase.from("gfk_contact_labels").upsert(ids.map(contact_id=>({label_id:p.data.label_id,contact_id})),{onConflict:"label_id,contact_id",ignoreDuplicates:true})
  :await (async()=>{for(const part of chunks(ids)){const x=await supabase.from("gfk_contact_labels").delete().eq("label_id",p.data.label_id).in("contact_id",part);if(x.error)return x;}return {error:null};})();
 if(r.error)return res.status(500).json({error:r.error.message});res.json({changed:ids.length});
});
/** Contacts who can be messaged now, optionally limited to a language and to any of some labels. */
app.get("/api/segment",auth,async(req:AuthRequest,res)=>{
 try{
  const lang=req.query.language==="en"||req.query.language==="kn"?req.query.language:null;
  const labelIds=String(req.query.labels??"").split(",").filter(x=>/^[0-9a-f-]{36}$/i.test(x));
  const all=req.query.all==="1";
  let allowed:Set<string>|null=null;
  if(labelIds.length){
   const {data:own}=await supabase.from("gfk_labels").select("id").eq("owner_id",req.ownerId!).in("id",labelIds);
   const ok=(own??[]).map(l=>l.id);
   const rows=ok.length?await allRows<{contact_id:string}>((f,t)=>supabase.from("gfk_contact_labels").select("contact_id").in("label_id",ok).order("contact_id").range(f,t)):[];
   allowed=new Set(rows.map(r=>r.contact_id));
  }
  const contacts=await allRows<any>((f,t)=>{let q=supabase.from("gfk_contacts").select("id,display_name,phone_e164,language,whatsapp_opt_in,opted_out_at,consent_source,consent_at").eq("owner_id",req.ownerId!).order("id").range(f,t);if(lang)q=q.eq("language",lang);if(!all)q=q.eq("whatsapp_opt_in",true).is("opted_out_at",null);return q;});
  const data=contacts.filter(c=>!allowed||allowed.has(c.id));
  res.json({data:data.slice(0,5000),total:data.length});
 }catch(e:any){res.status(500).json({error:e.message});}
});
app.get("/api/analytics",auth,async(req:AuthRequest,res)=>{
 try{
  const days=Math.min(365,Math.max(1,Number(req.query.days??30)));const since=new Date(Date.now()-days*86400000).toISOString();
  const rows=await allRows<RecipientRow>((f,t)=>supabase.from("gfk_campaign_recipients").select("campaign_id,status,provider_message_id,error_code,error_message,created_at").eq("owner_id",req.ownerId!).gte("created_at",since).order("id").range(f,t));
  const {data:camps,error}=await supabase.from("gfk_campaigns").select("id,name,template_name,created_at").eq("owner_id",req.ownerId!).limit(1000);
  if(error)return res.status(500).json({error:error.message});
  const {count:optouts}=await supabase.from("gfk_inbound_messages").select("id",{count:"exact",head:true}).eq("owner_id",req.ownerId!).eq("is_opt_out",true).gte("received_at",since);
  const {count:replies}=await supabase.from("gfk_inbound_messages").select("id",{count:"exact",head:true}).eq("owner_id",req.ownerId!).eq("is_opt_out",false).gte("received_at",since);
  res.json({days,...summarize(rows,camps??[]),optouts:optouts??0,replies:replies??0});
 }catch(e:any){res.status(500).json({error:e.message});}
});
/* ---------- birthdays and membership expiry ---------- */
app.get("/api/dates",auth,async(req:AuthRequest,res)=>{
 try{
  const rows=await allRows<any>((f,t)=>supabase.from("gfk_contacts").select("id,display_name,phone_e164,language,whatsapp_opt_in,opted_out_at,birth_date,membership_expires_on").eq("owner_id",req.ownerId!).order("id").range(f,t));
  res.json({data:rows.slice(0,5000),total:rows.length});
 }catch(e:any){res.status(500).json({error:e.message});}
});
app.post("/api/contacts/dates",auth,async(req:AuthRequest,res)=>{
 const d=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
 const p=z.object({id:z.string().uuid(),birth_date:d,membership_expires_on:d}).safeParse(req.body);
 if(!p.success||(p.data.birth_date&&!parseDate(p.data.birth_date))||(p.data.membership_expires_on&&!parseDate(p.data.membership_expires_on)))return res.status(400).json({error:"Enter valid dates"});
 const patch:Record<string,unknown>={updated_at:new Date().toISOString()};
 if(p.data.birth_date!==undefined)patch.birth_date=p.data.birth_date;
 if(p.data.membership_expires_on!==undefined)patch.membership_expires_on=p.data.membership_expires_on;
 const {error}=await supabase.from("gfk_contacts").update(patch).eq("owner_id",req.ownerId!).eq("id",p.data.id);
 if(error)return res.status(500).json({error:error.message});res.json({saved:true});
});

/* ---------- automation rules (sending is off unless AUTOMATION_ENABLED=true) ---------- */
const MAX_AUTO_RECIPIENTS=200;
const ruleBody=z.object({name:z.string().trim().min(3).max(80),kind:z.enum(["birthday","renewal"]),template_name:z.string().trim().min(1),template_language_code:z.string().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/),language:z.enum(["en","kn"]),audience:z.enum(["language","all"]).default("language"),days_before:z.number().int().min(0).max(60).default(0),sender_phone_number_id:z.string().regex(/^\d{5,30}$/).optional(),
 template_params:z.array(z.discriminatedUnion("source",[z.object({source:z.literal("contact_name"),fallback:z.string().trim().max(60).optional()}),z.object({source:z.literal("static"),value:z.string().trim().min(1).max(1024)})])).max(10).default([])});
async function contactsForRules(ownerId:string){return allRows<ContactDates>((f,t)=>supabase.from("gfk_contacts").select("id,language,whatsapp_opt_in,opted_out_at,birth_date,membership_expires_on").eq("owner_id",ownerId).eq("whatsapp_opt_in",true).is("opted_out_at",null).order("id").range(f,t));}
app.get("/api/automation",auth,async(req:AuthRequest,res)=>{
 const {data,error}=await supabase.from("gfk_automation_rules").select("*").eq("owner_id",req.ownerId!).order("created_at",{ascending:false});
 if(error)return res.status(500).json({error:error.message});
 res.json({engine_on:process.env.AUTOMATION_ENABLED==="true",dry_run:process.env.DRY_RUN==="true",data});
});
app.post("/api/automation",auth,async(req:AuthRequest,res)=>{
 const p=ruleBody.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Check the rule fields",details:p.error.flatten()});
 /* The audience column only exists once migration 008 has run; the default needs no column, so older rules keep working either way. */
 const {audience,sender_phone_number_id,...rest}=p.data;
 let sender:string|null;try{sender=await resolveSender(sender_phone_number_id);}catch(e:any){return res.status(400).json({error:e.message});}
 const {data,error}=await supabase.from("gfk_automation_rules").insert({...rest,...(audience==="all"?{audience}:{}),...(sender?{sender_phone_number_id:sender}:{}),owner_id:req.ownerId,enabled:false}).select().single();
 if(error)return res.status(500).json({error:error.message});res.status(201).json(data);
});
app.post("/api/automation/toggle",auth,async(req:AuthRequest,res)=>{
 const p=z.object({id:z.string().uuid(),enabled:z.boolean()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid request"});
 const {error}=await supabase.from("gfk_automation_rules").update({enabled:p.data.enabled}).eq("owner_id",req.ownerId!).eq("id",p.data.id);
 if(error)return res.status(500).json({error:error.message});res.json({enabled:p.data.enabled});
});
app.post("/api/automation/delete",auth,async(req:AuthRequest,res)=>{
 const p=z.object({id:z.string().uuid()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid request"});
 const {error}=await supabase.from("gfk_automation_rules").delete().eq("owner_id",req.ownerId!).eq("id",p.data.id);
 if(error)return res.status(500).json({error:error.message});res.json({deleted:true});
});
/** Who would be messaged if the rule ran now. Sends nothing. */
app.post("/api/automation/preview",auth,async(req:AuthRequest,res)=>{
 const p=z.object({id:z.string().uuid()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid request"});
 const {data:rule}=await supabase.from("gfk_automation_rules").select("*").eq("owner_id",req.ownerId!).eq("id",p.data.id).maybeSingle();
 if(!rule)return res.status(404).json({error:"Rule not found"});
 try{
  const due=dueContacts(rule,await contactsForRules(req.ownerId!),istToday(new Date()));
  const {data:done}=due.length?await supabase.from("gfk_automation_runs").select("contact_id,run_key").eq("rule_id",rule.id).in("contact_id",due.map(d=>d.id)):{data:[]};
  const seen=new Set((done??[]).map(r=>r.contact_id+"|"+r.run_key));
  const fresh=due.filter(d=>!seen.has(d.id+"|"+d.run_key));
  const {data:names}=fresh.length?await supabase.from("gfk_contacts").select("display_name,phone_e164").in("id",fresh.slice(0,10).map(f=>f.id)):{data:[]};
  res.json({would_send:fresh.length,already_sent:due.length-fresh.length,over_limit:fresh.length>MAX_AUTO_RECIPIENTS,sample:names??[]});
 }catch(e:any){res.status(500).json({error:e.message});}
});

/** Runs every enabled rule once. Each contact is claimed in gfk_automation_runs first, so a repeat run or a crash can never message the same person twice for the same occasion. */
async function runAutomation(now=new Date()){
 const ownerId=process.env.OWNER_USER_ID!;const today=istToday(now);
 const {data:rules}=await supabase.from("gfk_automation_rules").select("*").eq("owner_id",ownerId).eq("enabled",true);
 for(const rule of rules??[]){
  let result="Nothing due today";
  try{
   const due=dueContacts(rule,await contactsForRules(ownerId),today);
   if(due.length>MAX_AUTO_RECIPIENTS){result=`Skipped: ${due.length} contacts due, above the safety limit of ${MAX_AUTO_RECIPIENTS}. Check the dates or send manually.`;}
   else if(due.length){
    const {data:claimed,error:ce}=await supabase.from("gfk_automation_runs").upsert(due.map(d=>({rule_id:rule.id,contact_id:d.id,run_key:d.run_key})),{onConflict:"rule_id,contact_id,run_key",ignoreDuplicates:true}).select("contact_id");
    if(ce)throw new Error(ce.message);
    const ids=(claimed??[]).map(c=>c.contact_id);
    if(ids.length){
     const {data:camp,error:ie}=await supabase.from("gfk_campaigns").insert({owner_id:ownerId,name:`Auto: ${rule.name} ${today}`,template_name:rule.template_name,language:rule.language,category:"MARKETING",template_language_code:rule.template_language_code,template_params:rule.template_params,...(rule.sender_phone_number_id?{sender_phone_number_id:rule.sender_phone_number_id}:{}),status:"draft"}).select().single();
     if(ie||!camp)throw new Error(ie?.message??"Could not create campaign");
     const {error:re}=await supabase.from("gfk_campaign_recipients").insert(ids.map(id=>({owner_id:ownerId,campaign_id:camp.id,contact_id:id,status:"queued"})));
     if(re)throw new Error("Could not add recipients: "+re.message);
     await supabase.from("gfk_automation_runs").update({campaign_id:camp.id}).eq("rule_id",rule.id).in("contact_id",ids);
     await supabase.from("gfk_campaigns").update({status:"ready",recipient_count:ids.length}).eq("id",camp.id);
     await queue.add("dispatch-campaign",{campaignId:camp.id,ownerId},{jobId:`campaign-${camp.id}`,attempts:3,backoff:{type:"exponential",delay:5000},removeOnComplete:1000,removeOnFail:5000});
     result=`Queued ${ids.length} message${ids.length===1?"":"s"}`;
    }else result="Already sent for today";
   }
  }catch(e:any){result="Error: "+String(e?.message??e).slice(0,200);console.error("automation",rule.id,result);}
  await supabase.from("gfk_automation_rules").update({last_run_at:now.toISOString(),last_result:result}).eq("id",rule.id);
 }
}
if(process.env.AUTOMATION_ENABLED==="true"){
 console.log("Automation engine ON");
 setInterval(()=>{if(inSendWindow(new Date()))runAutomation().catch(e=>console.error("automation tick",e?.message));},15*60*1000);
}else console.log("Automation engine OFF (set AUTOMATION_ENABLED=true to run rules)");
app.get("/api/contacts",auth,async(req:AuthRequest,res)=>{
 const page=Math.max(0,Number(req.query.page??0)),limit=Math.min(100,Math.max(1,Number(req.query.limit??50)));
 const term=String(req.query.q??"").replace(/[,()%*\\_"'`:]/g," ").replace(/\s+/g," ").trim().slice(0,60);
 let qb=supabase.from("gfk_contacts").select("*",{count:"exact"}).eq("owner_id",req.ownerId!);
 if(term)qb=qb.or(`display_name.ilike.%${term}%,phone_e164.ilike.%${term}%,gym_member_id.ilike.%${term}%`);
 if(req.query.sort==="gym"){
  /* Gym IDs are text, so "10" would sort before "2". Sort the (small) id list as numbers here, then fetch just this page. */
  const all:{id:string;gym_member_id:string|null}[]=[];
  for(let from=0;from<20000;from+=1000){
   let q2=supabase.from("gfk_contacts").select("id,gym_member_id").eq("owner_id",req.ownerId!);
   if(term)q2=q2.or(`display_name.ilike.%${term}%,phone_e164.ilike.%${term}%,gym_member_id.ilike.%${term}%`);
   const {data:part,error:e2}=await q2.order("id").range(from,from+999);
   if(e2)return res.status(500).json({error:e2.message});
   all.push(...((part??[]) as any));if((part??[]).length<1000)break;
  }
  const ids=sortByGymId(all).slice(page*limit,page*limit+limit).map(r=>r.id);
  if(!ids.length)return res.json({data:[],total:all.length,page,limit});
  const {data:full,error:e3}=await supabase.from("gfk_contacts").select("*").eq("owner_id",req.ownerId!).in("id",ids);
  if(e3)return res.status(500).json({error:e3.message});
  const byId=new Map((full??[]).map((c:any)=>[c.id,c]));
  return res.json({data:ids.map(i=>byId.get(i)).filter(Boolean),total:all.length,page,limit});
 }
 const {data,error,count}=await qb.order("created_at",{ascending:false}).range(page*limit,page*limit+limit-1);
 if(error)return res.status(500).json({error:error.message});res.json({data,total:count,page,limit});
});
app.post("/api/contacts/import",auth,upload.single("file"),async(req:AuthRequest,res)=>{
 if(!req.file)return res.status(400).json({error:"Upload an .xlsx or .csv file"});
 let rows:any[]=[];try{const wb=XLSX.read(req.file.buffer,{type:"buffer"});rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:""});}catch{return res.status(400).json({error:"Could not read spreadsheet"});}
 const valid:any[]=[],invalid:any[]=[],noConsent:any[]=[];
 for(const [i,row] of rows.entries()){
  const optInRaw=["yes","true","1","opted-in"].includes(String(row.opt_in??row.consent??row.Consent??"").toLowerCase());
  if(!optInRaw){noConsent.push({row:i+2,reason:"No verified WhatsApp opt-in"});continue;}
  const parsed=contactSchema.safeParse({name:row.name??row.Name??"",phone:normalizePhone(row.phone??row.Phone??row.mobile??row.Mobile)??"",language:String(row.language??row.Language??"en").toLowerCase().startsWith("kn")?"kn":"en",opt_in:["yes","true","1","opted-in"].includes(String(row.opt_in??row.consent??row.Consent??"").toLowerCase()),consent_source:String(row.consent_source??row["Consent Source"]??""),consent_at:String(row.consent_at??row["Consent Date"]??"")});
  if(!parsed.success){invalid.push({row:i+2,reason:"Invalid fields: "+parsed.error.issues.map(x=>x.path.join(".")).join(", ")});continue;}
  if(!parsed.data.opt_in){invalid.push({row:i+2,reason:"No verified WhatsApp opt-in"});continue;}
  valid.push({owner_id:req.ownerId,display_name:parsed.data.name,phone_e164:parsed.data.phone,language:parsed.data.language,whatsapp_opt_in:true,consent_source:parsed.data.consent_source,consent_at:parsed.data.consent_at,...(parseDate(row.birth_date??row.dob??row.DOB??row["Birth Date"])?{birth_date:parseDate(row.birth_date??row.dob??row.DOB??row["Birth Date"])}:{}),...(parseDate(row.membership_expires??row.expiry??row["Membership Expiry"])?{membership_expires_on:parseDate(row.membership_expires??row.expiry??row["Membership Expiry"])}:{}),...gymFields(row)});
 }
 let inserted=0,duplicates=0;const insertedPhones=new Set<string>();
 for(let i=0;i<valid.length;i+=250){const batch=valid.slice(i,i+250);const {data,error}=await supabase.from("gfk_contacts").upsert(batch,{onConflict:"owner_id,phone_e164",ignoreDuplicates:true}).select("id,phone_e164");if(error)return res.status(500).json({error:error.message});for(const d of data??[])insertedPhones.add(String((d as any).phone_e164));inserted+=(data??[]).length;duplicates+=batch.length-(data??[]).length;}
 /* Contacts already in the list keep their consent untouched; only member details (gym ID, package, dates) are filled in. */
 let detailsUpdated=0,detailErrors=0;const ups=existingContactUpdates(valid,insertedPhones);
 for(let i=0;i<ups.length;i+=25){await Promise.all(ups.slice(i,i+25).map(async u=>{const {data,error}=await supabase.from("gfk_contacts").update({...u.details,updated_at:new Date().toISOString()}).eq("owner_id",req.ownerId!).in("phone_e164",[u.phone,"+"+u.phone]).select("id");if(error)detailErrors++;else if(data?.length)detailsUpdated++;}));}
 res.json({rows:rows.length,inserted,duplicates,details_updated:detailsUpdated,details_errors:detailErrors,invalid:invalid.length,no_consent:noConsent.length,invalid_rows:invalid.slice(0,100),no_consent_rows:noConsent.slice(0,100),note:"Rows without verified opt-in were excluded."});
});
app.post("/api/campaigns",auth,async(req:AuthRequest,res)=>{
 const schema=z.object({name:z.string().min(3).max(120),template_name:z.string().min(1),language:z.enum(["en","kn"]),category:z.enum(["MARKETING","UTILITY"]),media_url:z.string().url().optional(),scheduled_at:z.string().datetime().optional(),media_type:z.enum(["image","video","document"]).optional(),template_language_code:z.string().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/).optional(),sender_phone_number_id:z.string().regex(/^\d{5,30}$/).optional(),template_params:z.array(z.discriminatedUnion("source",[z.object({source:z.literal("contact_name"),fallback:z.string().trim().max(60).optional()}),z.object({source:z.literal("static"),value:z.string().trim().min(1).max(1024)})])).max(10).optional().default([])});
 const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"Invalid campaign fields",details:parsed.error.flatten()});
 if(parsed.data.media_url&&!parsed.data.media_type)return res.status(400).json({error:"media_type is required with media_url"});
 const wabaId=process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
 if(wabaId&&process.env.WHATSAPP_ACCESS_TOKEN&&process.env.DRY_RUN!=="true"){
  try{
   const r=await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION??"v23.0"}/${wabaId}/message_templates?name=${encodeURIComponent(parsed.data.template_name)}&fields=name,status,language,category,components`,{headers:{authorization:`Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`}});
   const j:any=await r.json();
   const wantCode=parsed.data.template_language_code??parsed.data.language;
   const tpl=(j?.data??[]).find((t:any)=>t.language===wantCode);
   if(!r.ok)return res.status(502).json({error:"Could not verify template with WhatsApp",detail:j?.error?.message});
   if(!tpl)return res.status(400).json({error:`No ${wantCode} template named ${parsed.data.template_name} found`});
   if(tpl.status!=="APPROVED")return res.status(400).json({error:`Template is ${tpl.status}, not APPROVED`});
   const bodyText=tpl.components?.find((c:any)=>c.type==="BODY")?.text??"";
   const needed=countBodyParams(bodyText);
   if(needed!==parsed.data.template_params.length)return res.status(400).json({error:`Template body needs ${needed} parameter(s); you provided ${parsed.data.template_params.length}`});
   const hasHeaderMedia=tpl.components?.some((c:any)=>c.type==="HEADER"&&["IMAGE","VIDEO","DOCUMENT"].includes(c.format));
   if(hasHeaderMedia&&!parsed.data.media_url)return res.status(400).json({error:"Template has a media header; provide media_url and media_type"});
  }catch(e:any){return res.status(502).json({error:"Could not verify template with WhatsApp",detail:e?.message});}
 }
 const body=req.body;
 let sender:string|null;try{sender=await resolveSender(parsed.data.sender_phone_number_id);}catch(e:any){return res.status(400).json({error:e.message});}
 const {data,error}=await supabase.from("gfk_campaigns").insert({owner_id:req.ownerId,...(sender?{sender_phone_number_id:sender}:{}),name:body.name,template_name:body.template_name,language:body.language,category:body.category,media_url:body.media_url??null,media_type:parsed.data.media_type??null,template_language_code:parsed.data.template_language_code??null,template_params:parsed.data.template_params,scheduled_at:body.scheduled_at??null,status:"draft"}).select().single();
 if(error)return res.status(500).json({error:error.message});res.status(201).json(data);
});
app.get("/api/campaigns",auth,async(req:AuthRequest,res)=>{
 const {data,error}=await supabase.from("gfk_campaigns").select("*,gfk_campaign_recipients(id,status)").eq("owner_id",req.ownerId!).order("created_at",{ascending:false}).limit(100);
 if(error)return res.status(500).json({error:error.message});res.json(data);
});
app.post("/api/campaigns/:id/prepare",auth,async(req:AuthRequest,res)=>{
 const {data:campaign,error}=await supabase.from("gfk_campaigns").select("*").eq("id",req.params.id).eq("owner_id",req.ownerId!).single();
 if(error||!campaign)return res.status(404).json({error:"Campaign not found"});
 if(campaign.status!=="draft")return res.status(409).json({error:"Only draft campaigns can be prepared"});
 const contactIds=req.body?.contact_ids;
 if(!Array.isArray(contactIds)||contactIds.length<1||contactIds.length>10000||contactIds.some((id:unknown)=>typeof id!=="string"))return res.status(400).json({error:"Provide 1 to 10,000 explicitly selected contact_ids"});
 /* Look the ids up in small chunks: one query with ~1,000 ids makes a URL too long for the database gateway. */
 const contacts:{id:string}[]=[];
 for(let i=0;i<contactIds.length;i+=100){
  const {data:part,error:ce}=await supabase.from("gfk_contacts").select("id").eq("owner_id",req.ownerId!).eq("whatsapp_opt_in",true).is("opted_out_at",null).in("id",contactIds.slice(i,i+100));
  if(ce)return res.status(500).json({error:ce.message});contacts.push(...(part??[]));
 }
 if(!contacts.length)return res.status(400).json({error:"No eligible opted-in contacts"});if(contacts.length!==new Set(contactIds).size)return res.status(400).json({error:"Some selected contacts are invalid, duplicated, opted out or not opted in"});
 const recipients=contacts.map(c=>({owner_id:req.ownerId,campaign_id:campaign.id,contact_id:c.id,status:"queued"}));
 for(let i=0;i<recipients.length;i+=500){const {error}=await supabase.from("gfk_campaign_recipients").insert(recipients.slice(i,i+500));if(error)return res.status(500).json({error:error.message});}
 const {error:ue}=await supabase.from("gfk_campaigns").update({status:campaign.scheduled_at?"scheduled":"ready",recipient_count:recipients.length}).eq("id",campaign.id).eq("owner_id",req.ownerId!);
 if(ue)return res.status(500).json({error:ue.message});
 const delay=campaign.scheduled_at?Math.max(0,new Date(campaign.scheduled_at).getTime()-Date.now()):0;
 try{await queue.add("dispatch-campaign",{campaignId:campaign.id,ownerId:req.ownerId},{jobId:`campaign-${campaign.id}`,delay,attempts:3,backoff:{type:"exponential",delay:5000},removeOnComplete:1000,removeOnFail:5000});}
 catch(qe:any){
  await supabase.from("gfk_campaign_recipients").delete().eq("campaign_id",campaign.id).eq("owner_id",req.ownerId!);
  await supabase.from("gfk_campaigns").update({status:"draft",recipient_count:0}).eq("id",campaign.id).eq("owner_id",req.ownerId!);
  return res.status(500).json({error:"Could not queue campaign; it was returned to draft",detail:qe?.message});
 }
 res.json({campaign_id:campaign.id,eligible_recipients:recipients.length,status:campaign.scheduled_at?"scheduled":"queued"});
});
app.post("/api/campaigns/:id/pause",auth,async(req:AuthRequest,res)=>{
 const {data:c}=await supabase.from("gfk_campaigns").select("id,status").eq("id",req.params.id).eq("owner_id",req.ownerId!).single();
 if(!c)return res.status(404).json({error:"Campaign not found"});
 if(!["processing","ready","scheduled"].includes(c.status))return res.status(409).json({error:`Cannot pause a ${c.status} campaign`});
 const {error}=await supabase.from("gfk_campaigns").update({status:"paused",updated_at:new Date().toISOString()}).eq("id",c.id).eq("owner_id",req.ownerId!);
 if(error)return res.status(500).json({error:error.message});
 res.json({campaign_id:c.id,status:"paused",note:"Messages already sent cannot be recalled. Sending stops within a few messages."});
});
app.post("/api/campaigns/:id/resume",auth,async(req:AuthRequest,res)=>{
 const {data:c}=await supabase.from("gfk_campaigns").select("id,status").eq("id",req.params.id).eq("owner_id",req.ownerId!).single();
 if(!c)return res.status(404).json({error:"Campaign not found"});
 if(c.status!=="paused")return res.status(409).json({error:"Only paused campaigns can be resumed"});
 const {count}=await supabase.from("gfk_campaign_recipients").select("id",{count:"exact",head:true}).eq("campaign_id",c.id).eq("status","queued");
 const {error}=await supabase.from("gfk_campaigns").update({status:"ready",updated_at:new Date().toISOString()}).eq("id",c.id).eq("owner_id",req.ownerId!);
 if(error)return res.status(500).json({error:error.message});
 await queue.add("dispatch-campaign",{campaignId:c.id,ownerId:req.ownerId},{jobId:`campaign-${c.id}-r${Date.now()}`,attempts:3,backoff:{type:"exponential",delay:5000},removeOnComplete:1000,removeOnFail:5000});
 res.json({campaign_id:c.id,status:"queued",remaining_recipients:count??0});
});
app.get("/webhooks/whatsapp", (req,res)=>{
 const mode=req.query["hub.mode"],token=req.query["hub.verify_token"],challenge=req.query["hub.challenge"];
 if(mode==="subscribe"&&token===process.env.WHATSAPP_VERIFY_TOKEN)return res.status(200).send(challenge);
 res.sendStatus(403);
});
app.post("/webhooks/whatsapp",async(req,res)=>{
 const signature=req.header("x-hub-signature-256")??"";
 const raw=(req as any).rawBody as Buffer|undefined;
 if(!raw||!process.env.WHATSAPP_APP_SECRET)return res.sendStatus(400);
 const expected="sha256="+crypto.createHmac("sha256",process.env.WHATSAPP_APP_SECRET).update(raw).digest("hex");
 const a=Buffer.from(signature),b=Buffer.from(expected);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.sendStatus(401);
 res.sendStatus(200); // acknowledge at once: a big send produces many status updates and Meta retries slow replies
 try{
 const payload:any=req.body;
 const changes=payload?.entry?.flatMap((e:any)=>e.changes??[])??[];
 for(const change of changes){
  const value=change.value??{};
  for(const status of value.statuses??[]){
   const {data:mine}=await supabase.from("gfk_campaign_recipients").select("id").eq("provider_message_id",status.id).limit(1);
   if(!mine?.length)continue; // a message sent by another system on the same number
   await supabase.from("gfk_webhook_events").upsert({provider_message_id:status.id,event_type:status.status,event_timestamp:String(status.timestamp??""),payload:status},{onConflict:"provider_message_id,event_type,event_timestamp",ignoreDuplicates:true});
   if(isKnownStatus(status.status)){
    const err=statusError(status);
    await supabase.from("gfk_campaign_recipients").update({status:status.status,...(status.status==="failed"?{error_code:err.code,error_message:err.message}:{}),updated_at:new Date().toISOString()}).eq("provider_message_id",status.id).in("status",overwritable(status.status));
   }
  }
  for(const message of value.messages??[]){
   const text=bodyOf(message);
   const waId=String(message.from??"").replace(/^\+/,"");
   if(!waId)continue;
   const optOut=isOptOut(text);
   const {data:known}=await supabase.from("gfk_contacts").select("id").eq("owner_id",process.env.OWNER_USER_ID!).in("phone_e164",[waId,"+"+waId]).limit(1);
   if(optOut){
    await supabase.from("gfk_contacts").update({whatsapp_opt_in:false,opted_out_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("owner_id",process.env.OWNER_USER_ID!).in("phone_e164",[waId,"+"+waId]);
    await supabase.from("gfk_suppression_list").upsert({owner_id:process.env.OWNER_USER_ID!,phone_e164:waId,reason:"inbound_"+text.trim().toLowerCase().replace(/\s+/g,"_")},{onConflict:"owner_id,phone_e164"});
   }
   // Keep replies only from people in this app's contact list, plus any opt-out request. Other chats on the shared number are not copied.
   if(known?.length||optOut){
    const profile=(value.contacts??[]).find((c:any)=>String(c.wa_id)===waId)?.profile?.name??"";
    await supabase.from("gfk_inbound_messages").upsert({owner_id:process.env.OWNER_USER_ID!,wa_message_id:String(message.id),from_phone:waId,contact_id:known?.[0]?.id??null,profile_name:profile,msg_type:String(message.type??"text"),body:text.slice(0,2000),is_opt_out:optOut,received_at:receivedAt(message)},{onConflict:"owner_id,wa_message_id",ignoreDuplicates:true});
   }
  }
 }
 }catch(e:any){console.error("Webhook processing failed:",e?.message);}
});
app.listen(Number(process.env.PORT??8080),"0.0.0.0",()=>console.log("GFK WhatsApp Sender API listening"));
