# Setup

## Prerequisites
- Node.js 20+ and npm
- Python 3.11+
- For device testing: Expo Go or a development build; Xcode (iOS) and/or Android Studio (Android)
- Optional: a Supabase project, an Anthropic API key, a RevenueCat project

## 1. Mobile app
```bash
cd apps/mobile
npm install
cp .env.example .env        # optional — leave empty for device-only mode
npx expo start              # i = iOS simulator, a = Android emulator, w = web
```
With no `.env`, accounts and data live on the device, the assistant answers from the built-in FAQ and the user's plan, and subscriptions show "not set up in this build".

Checks: `npm run typecheck`, `npm test`, and the bundle checks `npm run export:android` / `npm run export:ios`.

## 2. Database (Supabase)
1. Create a project at supabase.com (free tier is enough for development).
2. Apply the schema: either `supabase link --project-ref <ref> && supabase db push`, or paste `supabase/migrations/20261208000000_init.sql` into the SQL editor.
3. Load content: `python3 scripts/build_seed.py` (regenerates `supabase/seed.sql` from `/content`), then run `supabase/seed.sql` in the SQL editor.
4. Auth → Providers: enable Email. Auth → URL configuration: add the app scheme `aura://` to redirect URLs.
5. Make yourself an admin: `update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');`
6. Put the project URL and **anon** key in `apps/mobile/.env` and `apps/admin/.env`.

Local schema test (no Supabase needed, just Postgres): `PGUSER=postgres scripts/test_db.sh`.

## 3. AI server
```bash
cd server
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env         # add ANTHROPIC_API_KEY, SUPABASE_* values
set -a; . ./.env; set +a
uvicorn app.main:app --reload --port 8000
python -m pytest             # tests use a fake AI client — no API cost
```
Set `EXPO_PUBLIC_AI_API_URL=http://<your-computer-ip>:8000` in `apps/mobile/.env` to use it from a phone on the same network.

For an Anthropic key: on your own machine run `ant auth login` (or create a key in the Claude Console) and put it in `server/.env` only — never in the app.

## 4. Admin dashboard
```bash
cd apps/admin
npm install
cp .env.example .env         # same Supabase URL + anon key
npm run dev                  # http://localhost:5173 — sign in with a staff account
```

## 5. Subscriptions (optional)
1. Create products in App Store Connect and Google Play Console (monthly and annual, e.g. `aura_premium_monthly`, `aura_premium_annual`).
2. In RevenueCat: add both apps, an entitlement `premium`, an offering with the two packages, and set **app user ID** to the Supabase user id (the app does this automatically).
3. RevenueCat → Integrations → Webhooks: URL `https://<api>/v1/webhooks/revenuecat`, Authorization header = `REVENUECAT_WEBHOOK_AUTH`.
4. Put the public SDK keys in `apps/mobile/.env`. Purchases need a development or production build (not Expo Go).
