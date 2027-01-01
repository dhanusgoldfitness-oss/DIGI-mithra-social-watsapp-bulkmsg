# GFK WhatsApp Sender — implementation status

## Confirmed decisions
- Sender selected: +91 91644 40303 (Meta phone-number ID must be configured as a server secret).
- Dedicated Supabase project: `gfk-whatsapp-sender`; do not use DGF Command production.
- Owner-only application.
- Completely separate from existing Gold Fitness automation.
- Initial contact capacity target: 10,000 contacts.
- Web dashboard + Android companion.
- Indian timezone: Asia/Kolkata.

## Source implementation
- React dashboard in `src/`.
- Express API in `server/src/`.
- Queue worker in `server/src/worker.ts`.
- Isolated database migrations in `supabase/migrations/`.
- Android implementation specification in `mobile/README.md`.

## Live deployment verified — 2027-01-01
- Render API service: `gfk-whatsapp-sender-api`, branch `feature/gfk-owner-platform`, deployed successfully.
- Render web service: `gfk-whatsapp-sender-web`, branch `feature/gfk-owner-platform`, deployed successfully.
- Public API health endpoint returned `{"ok":true,"service":"gfk-whatsapp-sender-api","mode":"isolated"}`.
- Web app serves the owner sign-in screen.
- API logs confirm the delivery worker starts and the API listens successfully.
- Dedicated Render Key Value instance `gfk-whatsapp-sender-redis` is available in Singapore.
- Required environment-variable names are present on the API and web services. Secret values were not read or exposed; authenticated system-status validation remains required.
- The Supabase project is active in Mumbai (`ap-south-1`).

## Database and security validation — 2027-01-01
- Dedicated project contains GFK-prefixed tables with RLS enabled.
- Existing data was preserved; no member rows were changed or deleted during this validation.
- Applied and committed migration `010_owner_scope_policies_and_indexes.sql`.
- Added owner-scoped RLS for contact-label relationships and automation-run reads.
- Updated owner read policies to use scalar `(select auth.uid())` calls.
- Added indexes for the foreign-key join paths reported by the performance advisor.
- Re-ran Supabase advisors: no remaining RLS-enabled-without-policy findings and no health findings.
- Remaining security warning: leaked-password protection is disabled in Supabase Auth. Enable it in the Auth password security settings.

## WhatsApp account checks
- Selected sender +91 91644 40303 is registered and approved.
- A payment method is on file for the selected sender's messaging account.
- The separate Meta app `Gold_Fitness_Kengeri` has an app-level callback and WhatsApp fields configured, but it is not published.
- The selected sender's WhatsApp account is not yet subscribed to `Gold_Fitness_Kengeri`; it is currently subscribed to the existing `Gold-fitness-Automation` app. Do not change routing until the new API webhook URL is deployed and verified.
- A dedicated Meta System User token must remain stored as a Render secret.

## Remaining before controlled live pilot
1. Owner signs in to the live web app and verifies the dashboard/system status.
2. Verify secret values and configuration through the authenticated system-status screen without exposing them in chat or source control.
3. Confirm Meta template names, locale codes, components and approval state against the live Meta template inventory.
4. Deploy and verify the new Meta webhook subscription before changing sender routing from the existing automation app.
5. Complete end-to-end test of inbound STOP/UNSUBSCRIBE handling, consent suppression, queue retry behavior, status webhooks and owner audit logs.
6. Keep live sending disabled until the owner confirms the pilot audience and message content.
7. Build and validate the Android companion.

## Safety
No bulk campaign was sent as part of the deployment or database security work. Keep production sending behind owner confirmation and consent/template validation.

## Repository visibility
The GitHub repository is public. No secrets have been committed. Before production, make the repository private or move the code to a private repository; owner-only application authentication is still required regardless of repository visibility.
