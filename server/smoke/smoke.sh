#!/usr/bin/env bash
# Usage: TOKEN=<owner supabase access token> ./smoke/smoke.sh   (API must be running)
BASE=${BASE:-http://localhost:8080}
H=(-H "Authorization: Bearer $TOKEN")
step(){ printf '\n== %s\n' "$1"; }
step "health (no auth)"
curl -sf $BASE/health || { echo; echo "Cannot reach the API at $BASE. Start it first in another tab: npm run dev"; exit 1; }
step "unauthenticated /api/me (expect 401/403)"; curl -s -o /dev/null -w '%{http_code}\n' $BASE/api/me
[ -z "$TOKEN" ] && { echo; echo "Set TOKEN to continue authenticated checks."; exit 0; }
step "owner /api/me";               curl -s "${H[@]}" $BASE/api/me
step "import contacts.csv (expect inserted 2, invalid 2 (no opt-in + bad phone), duplicates 1)"
curl -s "${H[@]}" -F file=@"$(dirname "$0")/contacts.csv" $BASE/api/contacts/import
step "list contacts";               curl -s "${H[@]}" $BASE/api/contacts
step "webhook verify (expect smoke-challenge)"
curl -s "$BASE/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=smoke-verify-token&hub.challenge=smoke-challenge"
echo

# ---- campaign flow (API must run with DRY_RUN=true so nothing is sent to WhatsApp) ----
J(){ python3 -c "import sys,json;d=json.load(sys.stdin);$1"; }
CT=(-H "Content-Type: application/json")
APP_SECRET=$(grep '^WHATSAPP_APP_SECRET=' "$(dirname "$0")/../.env" | cut -d= -f2-)
CONTACTS=$(curl -s "${H[@]}" $BASE/api/contacts)
ID1=$(echo "$CONTACTS" | J "print([c['id'] for c in d['data'] if c['phone_e164'].lstrip('+')=='919000000001'][0])")
ID2=$(echo "$CONTACTS" | J "print([c['id'] for c in d['data'] if c['phone_e164'].lstrip('+')=='919000000002'][0])")
step "create campaign (expect status draft)"
CAMP=$(curl -s "${H[@]}" "${CT[@]}" -d '{"name":"Smoke campaign","template_name":"smoke_test","language":"en","category":"MARKETING","template_language_code":"en_US","template_params":[{"source":"contact_name","fallback":"there"},{"source":"static","value":"20% off"}]}' $BASE/api/campaigns)
echo "$CAMP" | J "print(d.get('status'), d.get('id'))" 2>/dev/null
CID=$(echo "$CAMP" | J "print(d['id'])" 2>/dev/null)
[ -z "$CID" ] && { echo "Campaign creation failed. Response:"; echo "$CAMP"; exit 1; }
step "reject bad language code (expect HTTP 400)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"name":"Bad lang","template_name":"x","language":"en","category":"MARKETING","template_language_code":"english"}' $BASE/api/campaigns
step "reject bad params: static value missing (expect HTTP 400)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"name":"Bad params","template_name":"x","language":"en","category":"MARKETING","template_params":[{"source":"static"}]}' $BASE/api/campaigns
step "prepare with an unknown contact id (expect HTTP 400)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"contact_ids":["00000000-0000-0000-0000-000000000001"]}' $BASE/api/campaigns/$CID/prepare
step "Smoke Two replies STOP via signed webhook (expect 200)"
BODY='{"entry":[{"changes":[{"value":{"messages":[{"from":"919000000002","text":{"body":"STOP"}}]}}]}]}'
SIG="sha256=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$APP_SECRET" | awk '{print $NF}')"
curl -s -o /dev/null -w '%{http_code}\n' -H "Content-Type: application/json" -H "x-hub-signature-256: $SIG" -d "$BODY" $BASE/webhooks/whatsapp
step "Smoke Two is now opted out (expect whatsapp_opt_in false, opted_out_at set)"
curl -s "${H[@]}" $BASE/api/contacts | J "print([(c['display_name'],c['whatsapp_opt_in'],bool(c['opted_out_at'])) for c in d['data'] if c['phone_e164'].lstrip('+')=='919000000002'])"
step "prepare including the opted-out contact (expect HTTP 400)"
curl -s -w ' -> %{http_code}\n' "${H[@]}" "${CT[@]}" -d "{\"contact_ids\":[\"$ID1\",\"$ID2\"]}" $BASE/api/campaigns/$CID/prepare
step "prepare with only the opted-in contact (expect eligible_recipients 1, status queued)"
curl -s "${H[@]}" "${CT[@]}" -d "{\"contact_ids\":[\"$ID1\"]}" $BASE/api/campaigns/$CID/prepare; echo
step "prepare the same campaign again (expect HTTP 409)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d "{\"contact_ids\":[\"$ID1\"]}" $BASE/api/campaigns/$CID/prepare
sleep 3
step "recipient status after worker runs (expect accepted, dry-run)"
curl -s "${H[@]}" $BASE/api/campaigns | J "c=[x for x in d if x['id']=='$CID'][0] if isinstance(d,list) else [x for x in d['data'] if x['id']=='$CID'][0]; print(c['status'], [r['status'] for r in c['gfk_campaign_recipients']])"

step "pause a completed campaign (expect HTTP 409)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" -X POST $BASE/api/campaigns/$CID/pause
step "campaign final status (expect completed)"
curl -s "${H[@]}" $BASE/api/campaigns | J "c=[x for x in (d if isinstance(d,list) else d['data']) if x['id']=='$CID'][0]; print(c['status'])"
step "pause an unknown campaign id (expect HTTP 404)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" -X POST $BASE/api/campaigns/00000000-0000-0000-0000-000000000001/pause

step "add a contact by hand (expect 201, phone stored as 919000000099)"
NEW=$(curl -s "${H[@]}" "${CT[@]}" -d '{"name":"Smoke Three","phone":"+91 90000 00099","language":"en","opt_in":true,"consent_source":"Smoke test, entered by owner"}' $BASE/api/contacts)
echo "$NEW"; NID=$(echo "$NEW" | J "print(d.get('id',''))")
step "add the same number again (expect HTTP 409)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"name":"Dup","phone":"9000000099","opt_in":true,"consent_source":"Smoke test"}' $BASE/api/contacts
step "add without opt-in (expect HTTP 400)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"name":"No","phone":"9000000098","opt_in":false,"consent_source":"Smoke test"}' $BASE/api/contacts
step "add the opted-out STOP number again (expect HTTP 409)"
curl -s -o /dev/null -w '%{http_code}\n' "${H[@]}" "${CT[@]}" -d '{"name":"Two","phone":"919000000002","opt_in":true,"consent_source":"Smoke test"}' $BASE/api/contacts
step "delete the contact (expect deleted 1)"
curl -s "${H[@]}" "${CT[@]}" -d "{\"ids\":[\"$NID\"]}" $BASE/api/contacts/delete
