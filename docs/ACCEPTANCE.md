# Acceptance status

How each acceptance test was verified. "E2E" = `apps/mobile/e2e/acceptance.mjs`, run against the web build of the app (same code as iOS/Android) on 2026-12-09, 19/19 passing.

| # | Test | Status | Evidence |
|---|---|---|---|
| 1 | A new user can register | ✅ | E2E: starts as a guest, logs a workout, is invited to save progress, creates an account and keeps all data (device account). Cloud sign-up uses Supabase Auth — not yet run against a live project |
| 2 | A user can complete onboarding | ✅ | E2E; age required, 13+ enforced (`planGenerator.test`) |
| 3 | Discover and select inspirations | ✅ | E2E (search → character → choose); free/premium limit enforced in `InspirationSheet` |
| 4 | Generate a personalised plan | ✅ | E2E; plan logic unit-tested (`plan.test.ts`) |
| 5 | Daily dashboard | ✅ | E2E |
| 6 | Complete and log a workout | ✅ | E2E: logs a set, finishes, task marked done |
| 7 | Track habits | ✅ | E2E |
| 8 | Appearance and fashion recommendations | ✅ | E2E |
| 9 | View progress | ✅ | E2E: shows the real logged workout and adherence |
| 10 | Change transformation goals | ✅ | E2E: edit → review → activate → plan v2 |
| 11 | AI answers with user context | ✅ partly | E2E: plan-aware offline answer. Live Claude answers need `ANTHROPIC_API_KEY`; request format verified against the SDK with a mocked transport, logic covered by `server/tests` |
| 12 | Guide explains features | ✅ | E2E |
| 13 | Guide answers FAQ | ✅ | E2E; 52 FAQ entries, editable in admin |
| 14 | Guide navigates to screens | ✅ | E2E: "Take me to my wardrobe" → opens Wardrobe |
| 15 | Routes specialist questions | ✅ | E2E (offline specialist); server router tested with fake client |
| 16 | Data persists after reopening | ✅ | E2E: new tab after activity shows the same data. A data-loss bug on restart was found and fixed during testing |
| 17 | No access to others' private data | ✅ | `scripts/test_db.sh`: 20 RLS checks incl. admin cannot read reflections/photos/AI messages |
| 18 | Subscriptions validated securely | ✅ | `server/tests`: webhook auth, Stripe signatures, idempotency, expiry; client never grants premium; users can't write `subscriptions` (RLS test) |
| 19 | Export or delete personal data | ✅ | E2E: JSON export downloads; delete account → cannot sign in again. Cloud deletion endpoint tested in `server/tests` |
| 20 | Core works during AI outage | ✅ | E2E runs with no AI server configured; server returns 503 and app falls back |

"Test on both Android and iOS": both bundles compile (`expo export --platform android|ios`). **Not yet run on physical devices or simulators** — that needs a Mac/Xcode or Android emulator, which this build environment doesn't have. Device-only features to check by hand: notifications, camera/photo picker, haptics, purchases and restore (sandbox).

## Known gaps (honest list)
- **AI illustrations** (Future Self): the UI, quota and premium gate exist, but no image provider is integrated, so the endpoint returns "not enabled". The avatar builder and saved looks work fully.
- **Stripe web checkout**: the webhook is implemented and tested; there is no web checkout page because the product is a mobile app. Add one only if you sell on the web.
- **Live services not exercised**: Supabase, Claude API and RevenueCat code paths are written and tested with stand-ins (local Postgres with a Supabase stub, mocked Claude transport, simulated webhooks), not against your real accounts.
- **Admin dashboard**: builds and typechecks; not yet run against a live Supabase project.
- **AI prompt edits in admin** are stored in the database for review; the server uses `server/app/prompts.json` until redeployed.
