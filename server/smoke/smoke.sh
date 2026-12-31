#!/usr/bin/env bash
# Usage: TOKEN=<owner supabase access token> ./smoke/smoke.sh   (API must be running)
BASE=${BASE:-http://localhost:8080}
H=(-H "Authorization: Bearer $TOKEN")
step(){ printf '\n== %s\n' "$1"; }
step "health (no auth)";            curl -s $BASE/health
step "unauthenticated /api/me (expect 401/403)"; curl -s -o /dev/null -w '%{http_code}\n' $BASE/api/me
[ -z "$TOKEN" ] && { echo; echo "Set TOKEN to continue authenticated checks."; exit 0; }
step "owner /api/me";               curl -s "${H[@]}" $BASE/api/me
step "import contacts.csv (expect inserted 2, invalid 2 (no opt-in + bad phone), duplicates 1)"
curl -s "${H[@]}" -F file=@"$(dirname "$0")/contacts.csv" $BASE/api/contacts/import
step "list contacts";               curl -s "${H[@]}" $BASE/api/contacts
step "webhook verify (expect smoke-challenge)"
curl -s "$BASE/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=smoke-verify-token&hub.challenge=smoke-challenge"
echo
