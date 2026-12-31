import "dotenv/config";
import {Worker} from "bullmq";
import { Redis as IORedis } from "ioredis";
import {createClient} from "@supabase/supabase-js";
import {buildComponents,type ParamSpec} from "./template.js";
const connection=new IORedis(process.env.REDIS_URL!,{maxRetriesPerRequest:null});
const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
const graphVersion=process.env.META_GRAPH_VERSION??"v23.0";
const phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID!;
const token=process.env.WHATSAPP_ACCESS_TOKEN!;
const worker=new Worker("gfk-whatsapp-delivery",async job=>{
 if(job.name!=="dispatch-campaign")return;
 const {campaignId,ownerId}=job.data as {campaignId:string;ownerId:string};
 const {data:campaign,error}=await db.from("gfk_campaigns").select("*").eq("id",campaignId).eq("owner_id",ownerId).single();
 if(error||!campaign)throw new Error("Campaign not found");
 const {data:recipients,error:re}=await db.from("gfk_campaign_recipients").select("id,contact_id").eq("campaign_id",campaignId).eq("status","queued").limit(10000);
 if(re)throw re;
 for(const recipient of recipients??[]){
  const {data:contact}=await db.from("gfk_contacts").select("phone_e164,display_name,language,whatsapp_opt_in,opted_out_at").eq("id",recipient.contact_id).single();
  if(!contact?.whatsapp_opt_in||contact.opted_out_at){await db.from("gfk_campaign_recipients").update({status:"suppressed"}).eq("id",recipient.id);continue;}
  const components=buildComponents((campaign.template_params??[]) as ParamSpec[],contact,campaign.media_url?{url:campaign.media_url,type:campaign.media_type??"image"}:null);
  if(!Array.isArray(components)){await db.from("gfk_campaign_recipients").update({status:"failed",error_code:"PARAM_INVALID",error_message:components.error}).eq("id",recipient.id);continue;}
  if(process.env.DRY_RUN==="true"){await db.from("gfk_campaign_recipients").update({status:"accepted",provider_message_id:`dry-run-${recipient.id}`}).eq("id",recipient.id);continue;}
  const payload={messaging_product:"whatsapp",to:contact.phone_e164,type:"template",template:{name:campaign.template_name,language:{code:campaign.language},components}};
  const response=await fetch(`https://graph.facebook.com/${graphVersion}/${phoneId}/messages`,{method:"POST",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},body:JSON.stringify(payload)});
  const body:any=await response.json();
  if(!response.ok){await db.from("gfk_campaign_recipients").update({status:"failed",error_code:String(body?.error?.code??"META_ERROR"),error_message:body?.error?.message??"WhatsApp API error"}).eq("id",recipient.id);continue;}
  await db.from("gfk_campaign_recipients").update({status:"accepted",provider_message_id:body?.messages?.[0]?.id??null}).eq("id",recipient.id);
 }
 await db.from("gfk_campaigns").update({status:"processing"}).eq("id",campaignId);
},{connection,concurrency:1,limiter:{max:30,duration:1000}});
worker.on("failed",(job,err)=>console.error("Queue job failed",job?.id,err.message));
console.log("GFK WhatsApp delivery worker started");
