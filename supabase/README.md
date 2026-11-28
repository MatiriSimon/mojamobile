# Supabase setup

1. Install the Supabase CLI and log in.
2. From this project directory, run:

```bash
npx supabase login
npx supabase init
npx supabase link --project-ref <project-reference>
npx supabase db push
npx supabase functions deploy create-campaign
npx supabase functions deploy donate
npx supabase functions deploy close-campaign
npx supabase secrets set SUPABASE_ANON_KEY=<publishable-or-anon-key>
```

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` secrets. `SUPABASE_URL` is commonly available automatically in hosted Edge Functions.

The Expo app invokes functions through `lib/edgeFunctions.ts`, for example:

```ts
await invokeEdgeFunction("create-campaign", {
  title: "New campaign",
  description: "Campaign details",
  goal_amount: 10000,
});
```
