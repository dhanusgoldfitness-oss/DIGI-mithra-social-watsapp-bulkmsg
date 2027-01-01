# GFK WhatsApp Sender

Private campaign-management frontend for GOLD FITNESS KENGERI.

## Current implementation

The V1 frontend is a responsive React + TypeScript + Vite workspace with:
- Overview dashboard and launch checklist
- Campaign list and draft creation
- Contacts and audience import preparation
- Message builder and WhatsApp-style preview
- Meta template library view
- Scheduled campaigns
- Sending queue, inbox, analytics and message history views
- Consent manager and suppression list views
- Team permissions, Meta connection and settings views

The UI currently uses illustrative preview data. It does not send WhatsApp messages, import member records, connect to Meta, or write to Supabase.

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

## Safety boundaries

- Use the official Meta WhatsApp Cloud API only.
- Never send to contacts without documented WhatsApp opt-in.
- Do not treat imported member records as consent.
- Keep Meta tokens and Supabase service credentials on the server only.
- Keep the WhatsApp Sender database isolated from GFK Command production data.
- Do not modify the existing Gold Fitness Automation service.
- Require an audience/consent validation and owner confirmation before campaign launch.

See [docs/architecture.md](docs/architecture.md) and [server/README.md](server/README.md) for the backend plan and integration boundaries.
