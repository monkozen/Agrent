# AgriRent simplified rental workflow

## User process
1. Farmer submits a request and accepts the electronic rental terms.
2. Owner reviews and signs/approves or rejects.
3. After approval, both parties meet, inspect the equipment, pay cash directly to the owner, and sign the printed receipt.
4. Either party records the physical handover in AgriRent. The person who records it automatically confirms their own side; the other party confirms after receiving/checking the equipment. The owner can start the rental once both sides are confirmed.
5. At return, both parties inspect the equipment and sign the return section of the same printed receipt.
6. Either party records the return; the recording party is automatically confirmed and the other party confirms. The owner can complete the rental after both confirmations.

AgriRent records each party's online acknowledgement. It does not witness the physical exchange or verify cash payment. Each party should keep a signed paper copy. Do not sign the return section in advance.

## Email setup
Email is optional. Rental actions are saved even when an email cannot be delivered.

### Testing without a domain
1. Create a Resend account and create an API key with Sending access.
2. In `.env.local`, set:

```env
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_key
RESEND_API_KEY=re_your_resend_api_key
RESEND_TEST_EMAIL=your-own-email-used-for-resend
EMAIL_FROM="AgriRent <onboarding@resend.dev>"
```

3. `RESEND_TEST_EMAIL` must be the email address associated with your Resend account. When using `onboarding@resend.dev`, AgriRent sends test notifications only to this address, not to farmers/owners. This is a Resend testing restriction, not an AgriRent limitation.
4. Restart the Next.js development server after editing `.env.local`.

### Sending to actual farmers and owners
To deliver to arbitrary user email addresses, buy/use a domain you control, add it under Resend > Domains, publish the DNS records Resend provides, and wait for verification. Then change `EMAIL_FROM` to an address on that verified domain, such as `AgriRent <notifications@yourdomain.com>`. Remove `RESEND_TEST_EMAIL` or leave it blank. A domain is not required to finish or test the rental workflow.

Keep all secret keys in `.env.local` only. Never prefix them with `NEXT_PUBLIC_`, commit them to Git, or share them in screenshots/messages.

## Database
No new migration is included. The app reuses the existing `rental_agreements`, `rental_inspections`, and `rental_damage_reports` tables and existing reservation status protections. The person who records a physical handover/return is automatically recorded as having confirmed their own side; the other party still has to confirm.

## Included email events
- New request
- Approval or rejection
- Handover recorded and mutually confirmed
- Return recorded and mutually confirmed
- Damage report submitted/answered
- Cancellation
- Rental completed

Scheduled reminder emails are not included; they require a scheduled job/cron configuration.
