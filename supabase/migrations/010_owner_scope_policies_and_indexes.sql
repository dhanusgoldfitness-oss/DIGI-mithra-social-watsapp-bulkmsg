-- Close the two RLS-without-policy gaps and optimize owner-scoped joins.
-- Additive only: no contact, campaign, or message data is changed or deleted.

drop policy if exists "owner reads own rules" on public.gfk_automation_rules;
create policy "owner reads own rules"
  on public.gfk_automation_rules
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "owner reads own inbound" on public.gfk_inbound_messages;
create policy "owner reads own inbound"
  on public.gfk_inbound_messages
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "owner reads own labels" on public.gfk_labels;
create policy "owner reads own labels"
  on public.gfk_labels
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "owner manages own contact labels"
  on public.gfk_contact_labels
  for all to authenticated
  using (
    exists (
      select 1 from public.gfk_contacts c
      where c.id = gfk_contact_labels.contact_id
        and c.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.gfk_labels l
      where l.id = gfk_contact_labels.label_id
        and l.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.gfk_contacts c
      where c.id = gfk_contact_labels.contact_id
        and c.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.gfk_labels l
      where l.id = gfk_contact_labels.label_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "owner reads own automation runs"
  on public.gfk_automation_runs
  for select to authenticated
  using (
    exists (
      select 1 from public.gfk_automation_rules r
      where r.id = gfk_automation_runs.rule_id
        and r.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.gfk_contacts c
      where c.id = gfk_automation_runs.contact_id
        and c.owner_id = (select auth.uid())
    )
    and (
      gfk_automation_runs.campaign_id is null
      or exists (
        select 1 from public.gfk_campaigns ca
        where ca.id = gfk_automation_runs.campaign_id
          and ca.owner_id = (select auth.uid())
      )
    )
  );

create index if not exists gfk_automation_rules_owner_idx
  on public.gfk_automation_rules(owner_id);
create index if not exists gfk_automation_runs_campaign_idx
  on public.gfk_automation_runs(campaign_id);
create index if not exists gfk_automation_runs_contact_idx
  on public.gfk_automation_runs(contact_id);
create index if not exists gfk_campaign_recipients_contact_idx
  on public.gfk_campaign_recipients(contact_id);
create index if not exists gfk_campaign_recipients_owner_idx
  on public.gfk_campaign_recipients(owner_id);
create index if not exists gfk_inbound_messages_contact_idx
  on public.gfk_inbound_messages(contact_id);
