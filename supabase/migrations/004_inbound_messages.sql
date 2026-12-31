-- Replies from customers, captured by the WhatsApp webhook (known contacts and opt-out requests only).
create table if not exists public.gfk_inbound_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  wa_message_id text not null,
  from_phone text not null,
  contact_id uuid references public.gfk_contacts(id) on delete set null,
  profile_name text not null default '',
  msg_type text not null default 'text',
  body text not null default '',
  is_opt_out boolean not null default false,
  reviewed boolean not null default false,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_id, wa_message_id)
);
create index if not exists gfk_inbound_owner_received_idx on public.gfk_inbound_messages(owner_id, received_at desc);
alter table public.gfk_inbound_messages enable row level security;
drop policy if exists "owner reads own inbound" on public.gfk_inbound_messages;
create policy "owner reads own inbound" on public.gfk_inbound_messages for select to authenticated using (owner_id = auth.uid());
notify pgrst, 'reload schema';
