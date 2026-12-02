MAVIS HELLEN WEBSITE — PAYOUT FORM SETUP

The existing images, videos, design, amount selection, currency converter, WhatsApp and Telegram links are retained.

IMPORTANT: The payout form is NOT live until the configuration below is completed and the Edge Function is deployed. It will show a setup message rather than falsely claiming that a submission succeeded.

1. Open config.js in VS Code.
2. Set SUPABASE_FUNCTION_URL to:
   https://YOUR_PROJECT_REF.supabase.co/functions/v1/payout-submit
   Replace YOUR_PROJECT_REF with the Project Reference shown in Supabase > Project Settings > General.
3. Set SUPABASE_ANON_KEY to the project's publishable/anon public key from Supabase > Project Settings > API Keys. This is a public browser key; never use the service_role/secret key here.
4. Set TURNSTILE_SITE_KEY to the Cloudflare Turnstile Site Key. The Site Key is public.
5. In Supabase Edge Functions > Secrets, ensure TURNSTILE_SECRET_KEY exists with the Cloudflare Secret Key. Never place this secret in config.js or share it.
6. Deploy the Edge Function using the included file:
   supabase/functions/payout-submit/index.ts
   Function name: payout-submit
   Keep JWT verification enabled (the browser sends the project's public anon/publishable key).
7. In Cloudflare Turnstile, add the final website hostname (not just localhost) to the widget. Local testing can use localhost. The widget's allowed hostname must match the website where it is served.
8. Test with a non-real/test record first. Confirm it appears in Supabase Table Editor > payout_submissions. Do not ask real participants to submit bank details until you have tested access controls, published a clear privacy notice, and verified that only authorized administrators can access the table.

DATABASE SECURITY
The table must have Row Level Security enabled and no SELECT/INSERT policies for anon or authenticated users. The Edge Function uses the server-only SUPABASE_SERVICE_ROLE_KEY supplied automatically by Supabase. Never put that key in website files.

PRIVACY / TRUST
Collect only details genuinely needed for a verified payout. State who operates the giveaway, why the data is collected, who can access it, how long it is retained, and how participants can request deletion. Never request PINs, OTPs, passwords, card numbers or online-banking credentials. Do not describe the website as official unless the owner has authorized that representation. Use only genuine recipient photos/testimonials with permission.
