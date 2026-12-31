create extension if not exists pgcrypto;
create table if not exists public.gfk_contacts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null default '', phone_e164 text not null, language text not null default 'en' check(language in ('en','kn')),
 whatsapp_opt_in boolean not null default false, consent_source text, consent_at timestamptz, opted_out_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_id,phone_e164)
);
create table if not exists public.gfk_campaigns (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null, template_name text not null, category text not null check(category in ('MARKETING','UTILITY')),
 language text not null check(language in ('en','kn')), media_url text, scheduled_at timestamptz,
 status text not null default 'draft' check(status in ('draft','scheduled','ready','processing','completed','paused','cancelled','failed')),
 recipient_count integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.gfk_campaign_recipients (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 campaign_id uuid not null references public.gfk_campaigns(id) on delete cascade,
 contact_id uuid not null references public.gfk_contacts(id) on delete cascade,
 status text not null default 'queued', provider_message_id text, error_code text, error_message text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(campaign_id,contact_id), unique(provider_message_id)
);
create table if not exists public.gfk_webhook_events (
 id uuid primary key default gen_random_uuid(), provider_message_id text not null, event_type text not null,
 event_timestamp text not null, payload jsonb not null default '{}'::jsonb, received_at timestamptz not null default now(),
 unique(provider_message_id,event_type,event_timestamp)
);
create table if not exists public.gfk_suppression_list (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 phone_e164 text not null, reason text not null default 'opt_out', created_at timestamptz not null default now(), unique(owner_id,phone_e164)
);
create index if not exists gfk_contacts_owner_optin_idx on public.gfk_contacts(owner_id,whatsapp_opt_in) where opted_out_at is null;
create index if not exists gfk_campaigns_owner_created_idx on public.gfk_campaigns(owner_id,created_at desc);
create index if not exists gfk_recipients_campaign_status_idx on public.gfk_campaign_recipients(campaign_id,status);
alter table public.gfk_contacts enable row level security;
alter table public.gfk_campaigns enable row level security;
alter table public.gfk_campaign_recipients enable row level security;
alter table public.gfk_suppression_list enable row level security;
alter table public.gfk_webhook_events enable row level security;
create policy "owner manages own contacts" on public.gfk_contacts for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages own campaigns" on public.gfk_campaigns for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages own recipients" on public.gfk_campaign_recipients for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner manages own suppressions" on public.gfk_suppression_list for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "owner reads own webhook events" on public.gfk_webhook_events for select to authenticated using(exists(select 1 from public.gfk_campaign_recipients r where r.provider_message_id=gfk_webhook_events.provider_message_id and r.owner_id=auth.uid()));
