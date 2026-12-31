# GFK WhatsApp Sender — implementation plan

## Scope
Private owner-controlled campaign manager for Gold Fitness Kengeri. Web dashboard and Android companion. Use the selected Meta business (Dhanus Gold fitness) and a separately selected registered production phone number.

## Isolation
- Dedicated Supabase project; do not touch DGF Command production tables.
- Dedicated Render API/worker services; do not modify the existing Gold Fitness Automation service.
- Dedicated app schema and storage bucket.
- No member import or message send until consent is verified.

## Data model
- profiles: auth user and role (authorization from app_metadata/server-side role table, not editable user_metadata)
- contacts: phone_e164, display_name, preferred_language, whatsapp_opt_in, consent_source, consent_at, opt_out_at
- campaigns: name, category, language, template_name, media_url, scheduled_at, status, created_by
- campaign_recipients: campaign_id, contact_id, delivery_state, provider_message_id, error_code
- templates: locale, name, category, approval_state, variable_schema
- webhook_events: provider_event_id unique, payload_redacted, received_at
- audit_logs: actor, action, target, timestamp

## Safety and compliance
- Marketing only to opted-in recipients.
- Template sends outside the customer-service window must use approved templates.
- Process STOP/opt-out requests and suppress immediately.
- Queue with rate limits and retry only transient failures.
- Webhook event processing is idempotent.
- Preview recipient count and content before send; require owner confirmation.
- No unofficial WhatsApp Web automation, contact scraping or randomized throttling to evade platform controls.

## Delivery milestones
1. Dedicated project and schema/RLS.
2. Meta sender selection, token storage and payment readiness.
3. Contact import with duplicate and consent validation.
4. Campaign composer and approved templates.
5. Queue, scheduler and media support.
6. Signed webhooks and delivery analytics.
7. Android companion.
8. Staging tests, opt-out tests and controlled pilot.

## Current blockers
- Two registered production numbers exist; owner must choose the sender.
- Meta billing has no payment method on the primary Gold Fitness account, so billable delivery may not reach recipients until payment is configured.
- Select the Supabase account/project for a new isolated project; never use DGF Command production.
- Generate a dedicated Meta System User token with the required messaging and management permissions. Never paste it into source control or chat.
