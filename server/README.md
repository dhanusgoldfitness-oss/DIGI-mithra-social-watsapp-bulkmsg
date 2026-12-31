# API and worker implementation

Planned service: Node.js + TypeScript + Express, deployed as a new isolated Render web service and worker. Do not reuse or alter the existing Gold Fitness Automation service.

Responsibilities:
- Supabase Auth JWT verification and owner/admin authorization.
- Import and validate CSV/XLSX contacts; normalize E.164 phone numbers and record opt-in provenance.
- Campaign creation, template validation and audience snapshot.
- Queue jobs with BullMQ/Redis; respect Meta throughput, quality and template rules.
- Send only via official WhatsApp Cloud API using approved templates when required.
- Verify Meta webhook signatures; persist message status events idempotently.
- Suppress opt-outs, duplicates, invalid numbers and blocked contacts.
- Never expose service-role keys or WhatsApp tokens to the browser.

No live sender is configured in this starter. Configure secrets only in the server environment after the user selects a sender number and a separate Supabase project.
