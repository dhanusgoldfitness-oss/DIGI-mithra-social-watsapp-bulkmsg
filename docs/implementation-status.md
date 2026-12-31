# GFK WhatsApp Sender — implementation status

## Confirmed decisions
- Sender selected: +91 91644 40303 (Meta phone-number ID must be configured as a server secret).
- New dedicated Supabase project; do not use DGF Command production.
- Owner-only application.
- Completely separate from existing Gold Fitness automation.
- Initial contact capacity target: 10,000 contacts.
- Web dashboard + Android companion.
- Indian timezone: Asia/Kolkata.

## Source implementation
- React dashboard starter in `src/`.
- Express API starter in `server/src/`.
- Queue worker starter in `server/src/worker.ts`.
- Initial isolated database migration in `supabase/migrations/`.
- Android implementation specification in `mobile/README.md`.

## Required before deployment
1. Owner selects the Supabase organization and project account; project creation is not yet authorized by organization choice.
2. Configure the Meta system-user token, selected phone-number ID, webhook verify token and app secret as Render secrets.
3. Add a payment method to the selected WhatsApp billing account.
4. Confirm template names, locale codes, components and approval state against Meta template inventory.
5. Complete server hardening: signed webhook reconciliation, per-campaign recipient selection, scheduled dispatch worker, idempotent retries, opt-out inbound handling, rate-limit policy, audit logging, and test suite.
6. Add Supabase Auth login UI and connect the web frontend to the API.
7. Build Android source and connect to the same API.
8. Deploy isolated API and worker services only after credentials and database are configured.

## Safety
No bulk campaign is sent by this starter. It must remain in staging until owner consent, template approval, billing and sender configuration are verified.
