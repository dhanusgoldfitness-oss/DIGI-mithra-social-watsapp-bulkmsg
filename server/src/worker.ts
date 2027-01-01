import "dotenv/config";
import {Worker} from "bullmq";
import { Redis as IORedis } from "ioredis";
import {createClient} from "@supabase/supabase-js";
import {buildComponents,metaLanguageCode,type ParamSpec} from "./template.js";
import {sendWithRetry,finalStatus,type Counts} from "./send.js";

const connection=new IORedis(process.env.REDIS_URL!,{maxRetriesPerRequest:null});
const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
const graphVersion=process.env.META_GRAPH_VERSION??"v23.0";
const phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID!;
const token=process.env.WHATSAPP_ACCESS_TOKEN!;
const dryRun=process.env.DRY_RUN==="true";
const perSecond=Math.max(1,Number(process.env.MESSAGES_PER_SECOND??20));
const sleep=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
const PAGE=500;

async function setRecipient(id:string,patch:Record<string,unknown>){
 const {error}=await db.from("gfk_campaign_recipients").update({...patch,updated_at:new Date().toISOString()}).eq("id",id);
 if(error)throw error;
}
async function count(campaignId:string,status:string|string[]){
 const q=db.from("gfk_campaign_recipients").select("id",{count:"exact",head:true}).eq("campaign_id",campaignId);
 const {count:n,error}=await (Array.isArray(status)?q.in("status",status):q.eq("status",status));
 if(error)throw error;return n??0;
}
async function counts(campaignId:string):Promise<Counts>{
 const [queued,sending,accepted,failed,suppressed]=await Promise.all([count(campaignId,"queued"),count(campaignId,"sending"),count(campaignId,"accepted"),count(campaignId,["failed"]),count(campaignId,"suppressed")]);
 const {count:total}=await db.from("gfk_campaign_recipients").select("id",{count:"exact",head:true}).eq("campaign_id",campaignId);
 return {queued,sending,accepted,failed,other:Math.max(0,(total??0)-queued-sending-accepted-failed-suppressed)};
}

const worker=new Worker("gfk-whatsapp-delivery",async job=>{
 if(job.name!=="dispatch-campaign")return;
 const {campaignId,ownerId}=job.data as {campaignId:string;ownerId:string};
 const {data:campaign,error}=await db.from("gfk_campaigns").select("*").eq("id",campaignId).eq("owner_id",ownerId).single();
 if(error||!campaign)throw new Error("Campaign not found");
 if(["paused","cancelled","completed"].includes(campaign.status))return;
 await db.from("gfk_campaigns").update({status:"processing",updated_at:new Date().toISOString()}).eq("id",campaignId);

 // Anything still "sending" belongs to a crashed run: we cannot know if Meta got it, so never auto-resend.
 await db.from("gfk_campaign_recipients").update({status:"failed",error_code:"SEND_UNCERTAIN",error_message:"Worker stopped while sending; check WhatsApp before resending",updated_at:new Date().toISOString()}).eq("campaign_id",campaignId).eq("status","sending");

 let stopped=false;
 while(!stopped){
  const {data:batch,error:re}=await db.from("gfk_campaign_recipients").select("id,contact_id").eq("campaign_id",campaignId).eq("status","queued").order("created_at").limit(PAGE);
  if(re)throw re;
  if(!batch?.length)break;
  for(const [i,recipient] of batch.entries()){
   if(i%25===0){
    const {data:cur}=await db.from("gfk_campaigns").select("status").eq("id",campaignId).single();
    if(cur&&["paused","cancelled"].includes(cur.status)){stopped=true;break;}
   }
   // Claim: only one worker can move a recipient from queued to sending.
   const {data:claimed,error:ce}=await db.from("gfk_campaign_recipients").update({status:"sending",updated_at:new Date().toISOString()}).eq("id",recipient.id).eq("status","queued").select("id");
   if(ce)throw ce;
   if(!claimed?.length)continue;
   try{
    // Consent and suppression re-checked immediately before every send.
    const {data:contact}=await db.from("gfk_contacts").select("phone_e164,display_name,language,whatsapp_opt_in,opted_out_at").eq("id",recipient.contact_id).single();
    const {data:suppressed}=contact?await db.from("gfk_suppression_list").select("id").eq("owner_id",ownerId).in("phone_e164",[contact.phone_e164,contact.phone_e164.replace(/^\+/,""),"+"+contact.phone_e164.replace(/^\+/,"")]).limit(1):{data:null};
    if(!contact?.whatsapp_opt_in||contact.opted_out_at||suppressed?.length){await setRecipient(recipient.id,{status:"suppressed"});continue;}
    const sender:string=(campaign as any).sender_phone_number_id||phoneId;
    const components=buildComponents((campaign.template_params??[]) as ParamSpec[],contact,campaign.media_url?{url:campaign.media_url,type:campaign.media_type??"image"}:null);
    if(!Array.isArray(components)){await setRecipient(recipient.id,{status:"failed",error_code:"PARAM_INVALID",error_message:components.error});continue;}
    if(dryRun){await setRecipient(recipient.id,{status:"accepted",provider_message_id:`dry-run-${recipient.id}`});continue;}
    const payload={messaging_product:"whatsapp",to:contact.phone_e164,type:"template",template:{name:campaign.template_name,language:{code:metaLanguageCode(campaign)},components}};
    const result=await sendWithRetry({fetchFn:fetch as any,sleep},`https://graph.facebook.com/${graphVersion}/${sender}/messages`,{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(payload)});
    if(result.ok)await setRecipient(recipient.id,{status:"accepted",provider_message_id:result.messageId});
    else await setRecipient(recipient.id,{status:"failed",error_code:result.code,error_message:`${result.message} (after ${result.attempts} attempt${result.attempts===1?"":"s"})`});
    await sleep(1000/perSecond);
   }catch(e){
    // Unexpected error mid-send: outcome unknown, leave for review rather than risk a duplicate.
    await db.from("gfk_campaign_recipients").update({status:"failed",error_code:"SEND_UNCERTAIN",error_message:String((e as any)?.message??e).slice(0,300),updated_at:new Date().toISOString()}).eq("id",recipient.id);
   }
  }
 }
 if(!stopped){
  const status=finalStatus(await counts(campaignId));
  await db.from("gfk_campaigns").update({status,updated_at:new Date().toISOString()}).eq("id",campaignId).in("status",["processing","ready","scheduled"]);
 }
},{connection,concurrency:1,limiter:{max:30,duration:1000}});
worker.on("failed",async (job,err)=>{
 console.error("Queue job failed",job?.id,err.message);
 const cid=(job?.data as any)?.campaignId;
 if(cid&&job&&job.attemptsMade>=(job.opts.attempts??1))await db.from("gfk_campaigns").update({status:"failed",updated_at:new Date().toISOString()}).eq("id",cid);
});
console.log("GFK WhatsApp delivery worker started");
