# Deployment

Nothing here has been run against real accounts. Every step below needs your credentials and, for the stores, Apple/Google review. Costs are noted where they apply.

## 1. Database — Supabase
1. Create a production project (paid plans add backups and higher limits).
2. `supabase link --project-ref <ref>` then `supabase db push` (applies `supabase/migrations`).
3. Run `supabase/seed.sql` once to load content.
4. Auth: enable email confirmation, set the site URL and `aura://` redirect, configure SMTP for production email.
5. Promote your admin account (see SETUP.md step 2.5).

## 2. AI server — any container host
The server is a standard ASGI app:
```bash
pip install -r server/requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2   # run from server/
```
- It reads `/content/routes.json`, so deploy it with the `content/` folder next to `server/` (or copy it in).
- Set the variables from ENVIRONMENT.md as secrets on the host. Serve over HTTPS.
- Health check: `GET /health`.
- Point RevenueCat's webhook to `https://<api>/v1/webhooks/revenuecat`, and Stripe's (if used) to `/v1/webhooks/stripe` with events `customer.subscription.*`. Put the Supabase user id in the Stripe subscription's `metadata.user_id`.
- Cost controls are built in: per-user daily limits, a burst limit, a monthly budget guard (`MONTHLY_AI_BUDGET_USD`), cheaper model for routing and simple questions, cached FAQ-type answers, and prompt caching. Monitor spend in Admin → AI usage & cost.
- Note: the burst limiter and answer cache are in-process. With several instances, limits are still enforced daily via the database; the per-minute burst limit becomes per-instance.

## 3. Admin dashboard — static hosting
```bash
cd apps/admin && npm ci && npm run build      # outputs dist/
```
Host `dist/` on any static host, ideally behind an access restriction (it is also protected by sign-in + database roles). Add its origin to the server's `ALLOWED_ORIGINS`.

## 4. Mobile apps — EAS Build and Submit
Prerequisites: an Expo account, an Apple Developer Program membership (annual fee) and a Google Play developer account (one-off fee).

1. Set production values in `apps/mobile/.env` or as EAS environment variables (`eas env:create`).
2. Change identifiers if needed: `app.json` → `ios.bundleIdentifier`, `android.package` (currently `app.aura.transform`).
3. `cd apps/mobile && npx eas-cli login && npx eas-cli init` (adds the EAS project id).
4. Build:
   - Internal test builds: `npx eas-cli build --profile preview --platform all`
   - Store builds: `npx eas-cli build --profile production --platform all` (EAS manages signing keys and certificates; build numbers auto-increment)
5. Submit (after creating the app records in App Store Connect and Play Console):
   - iOS: set `submit.production.ios.ascAppId` in `eas.json`, then `npx eas-cli submit -p ios --profile production`
   - Android: create a Play service account with release permissions, save its key as `apps/mobile/google-play-service-account.json` (git-ignored), then `npx eas-cli submit -p android --profile production` (uploads to the **internal** track)
6. Store listing requirements you must complete in each console:
   - Privacy policy URL and terms of use (required for subscriptions)
   - App Privacy (Apple) / Data safety (Google) forms: account email, fitness data, optional photos, purchase history; data linked to the user, not used for tracking, deletable in-app
   - Age rating questionnaire (AURA is 13+ and applies under-18 safeguards)
   - In-app account deletion is implemented (Profile → Privacy & data), which both stores require
   - Subscription products, pricing, and the review screenshot of the paywall
   - Screenshots: `docs/screenshots` has development captures; produce final ones on real devices
7. Promote from internal testing → closed/open testing → production when review passes.

## Release checklist
- [ ] `npm run typecheck && npm test` in `apps/mobile`; `python -m pytest` in `server`; `scripts/test_db.sh`
- [ ] End-to-end walkthrough: `node apps/mobile/e2e/acceptance.mjs`
- [ ] Test on a physical iPhone and Android phone: notifications, camera/photo picker, purchases (sandbox), restore, account deletion
- [ ] Legal review of character naming/description use in your target markets
- [ ] Privacy policy and terms published
