# Android companion

Planned native app: Kotlin + Jetpack Compose.

Screens:
- Owner sign-in (Supabase Auth)
- Overview and campaign status
- Contacts and import review
- Campaign composer (text, image, video)
- Kannada / English template picker
- Schedule and reports

The Android client calls the same authenticated backend as the web dashboard. It must never store the WhatsApp access token or Supabase service-role key. This folder is the implementation specification; Android source has not yet been generated.
