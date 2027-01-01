-- Which WhatsApp number a campaign or automation rule sends from.
-- NULL means the default number set in the server settings, so existing rows keep working.
alter table public.gfk_campaigns add column if not exists sender_phone_number_id text;
alter table public.gfk_automation_rules add column if not exists sender_phone_number_id text;
