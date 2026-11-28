# Security fixes: how to apply

These changes close the issues found in the audit: unauthenticated admin and
superadmin APIs, open database policies, a client-trusting payment flow, and a
broken superadmin login.

## Order matters

1. **Audit your live Supabase project.** Run `01_audit_queries.sql` (read-only).
   Save the output of query 2: it is your backup of the current policies.
2. **Install the payment function.** Run `02_payment_hardening.sql`. It also adds a `metadata` column to `payments` (your live table lacks it).
3. **Deploy the new application code** (this patch).
4. **Tighten the database.** Run `03_rls_policies.sql` *after* step 3. The new
   payment code writes with the server key; the old code wrote with the user's
   own session and would break once the policies are tightened.
5. **Add the Paystack webhook** in the Paystack dashboard
   (Settings > API Keys & Webhooks) pointing to
   `https://<your-domain>/api/payments/webhook`.

## Supabase dashboard checks (no SQL)

- **Authentication > Providers > Email:** if users are only ever created by
  admins, turn **off** "Allow new users to sign up". Otherwise anyone can call
  the public sign-up endpoint with your anon key.
- **Authentication > URL Configuration:** make sure the redirect URLs list only
  your real domains.
- If `SUPABASE_SERVICE_ROLE_KEY` has ever been shared, committed or pasted
  anywhere, rotate it (Project Settings > API) and update your host's env vars.
- Confirm you recognise every `admin` and `superadmin` user (audit query 5).

## Environment variables

| Variable | Needed | Notes |
|---|---|---|
| `PAYSTACK_SECRET_KEY` | yes | Also signs/verifies webhooks |
| `NEXT_PUBLIC_BASE_URL` | recommended | Used to validate the payment callback URL |
| `MAX_ELECTRICITY_PURCHASE` | optional | Default 500000 (naira) |
| `FRAME_ANCESTORS` | optional | Default `'self'`. Set only if you must embed the app elsewhere |
| `CORS_ORIGINS` | optional | Single origin, only if a browser app on another origin calls the API. Native mobile apps do not need it |
| `MONGO_URL`, `DB_NAME` | no longer used | Remove them |

## Behaviour changes to expect

- `/api/admin/users`, `/api/announcements` and every `/api/superadmin/*` route
  now require a signed-in user with the right role. Admin-created users are
  always placed in the admin's own estate.
- A `superadmin` can now sign in and is sent to `/superadmin/requests`. The
  `/superadmin` pages are protected by the middleware.
- Payments: the server decides the amount (charges) and the tariff
  (electricity). The browser's values are ignored. Payments that cannot be
  matched are stored as `needs_review` instead of being lost.
- Gate scanner: a QR code from a *different* estate now shows "Invalid QR Code"
  rather than "Wrong Estate", because the database no longer reveals other
  estates' residents to security staff.
- `/api/test-email` is superadmin-only.

## Not changed here (separate steps)

- **Next.js upgrade.** The app is on Next 14.2.3. Recent Next.js security
  releases only patch 15.5.x and 16.x, so 14.x is effectively unsupported. See
  the upgrade notes in the assistant's summary: it needs a local
  `yarn install` and `yarn build` to verify, which could not be done here.
- Bearer-token support for the mobile app (next phase).
