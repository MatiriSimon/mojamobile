# Supabase setup

The app reads public active campaigns directly from Supabase. Campaign creation,
payment initiation, payment status, and provider callbacks use Edge Functions.
Only gateway-confirmed donations are marked `successful` and included in raised
totals or public supporter lists.

## Database

Link the project and apply the migrations:

```bash
npx supabase login
npx supabase link --project-ref <project-reference>
npx supabase db push
```

The migrations add campaign cover/end-date fields, donation/payment metadata,
public summary/supporter RPCs, and a trigger that increases a campaign's raised
amount only when a pending donation becomes successful. The public supporter
function returns only donor display name, amount, currency, and date; it never
exposes donor contact or gateway details.

## Edge Functions

Deploy these functions:

```bash
npx supabase functions deploy create-campaign
npx supabase functions deploy close-campaign
npx supabase functions deploy donate
npx supabase functions deploy donation-status
npx supabase functions deploy payment-webhook
```

Set server-side secrets in the Supabase project. Never put provider secrets in
the Expo app's `EXPO_PUBLIC_*` environment:

- `SUPABASE_ANON_KEY` (or the project's anon key)
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_CALLBACK_URL` (optional checkout return URL)
- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_SHORTCODE`
- `MPESA_PASSKEY`
- `MPESA_ENV` (`sandbox` or `production`; `MPESA_ENVIRONMENT` is also accepted)

The M-Pesa callback URL is generated from `SUPABASE_URL` and points to
`/functions/v1/payment-webhook?gateway=mpesa`.
Configure Paystack to send transaction webhooks to
`https://<project-ref>.supabase.co/functions/v1/payment-webhook`. Paystack
webhooks are signature-checked and verified against the Paystack transaction
API. M-Pesa success callbacks are checked against the STK query API.

For local development, provide the same Edge Function secrets to the local
Supabase stack using `npx supabase secrets set` or a local functions `.env`
file. Configure the Expo app with `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
