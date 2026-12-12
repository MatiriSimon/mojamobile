# Supabase setup

The app reads public active campaigns directly from Supabase. Campaign creation,
payment initiation, payment status, and provider callbacks use Edge Functions.
Only gateway-confirmed donations are marked `successful` and included in raised
amounts or public supporter lists.

The campaign schema uses `creator_id` and `current_amount`. Donation retries use
the donation UUID as their request key; the Paystack checkout URL is returned to
the app and is not stored in `donations`.

## Database

The app uses the existing public tables without requiring migrations. Campaign
totals are read from `campaigns.current_amount`, which the existing database
trigger maintains. The supporter view calls the `campaign-supporters` Edge
Function, which selects only donor display name, amount, currency, and date.

## Edge Functions

Deploy these functions:

```bash
npx supabase functions deploy create-campaign
npx supabase functions deploy close-campaign
npx supabase functions deploy donate
npx supabase functions deploy donation-status
npx supabase functions deploy campaign-supporters
npx supabase functions deploy mpesa-webhook
npx supabase functions deploy paystack-webhook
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
`/functions/v1/mpesa-webhook`.
Configure Paystack to send transaction webhooks to
`https://<project-ref>.supabase.co/functions/v1/paystack-webhook`. Paystack
webhooks are signature-checked and verified against the Paystack transaction
API. M-Pesa success callbacks are checked against the STK query API.
Update the Paystack webhook URL after deploying. The old combined
`payment-webhook` endpoint can be removed after any in-flight M-Pesa payments
have completed.

For local development, provide the same Edge Function secrets to the local
Supabase stack using `npx supabase secrets set` or a local functions `.env`
file. Configure the Expo app with `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
