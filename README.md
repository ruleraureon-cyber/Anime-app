# AURA — Become Your Own Main Character

AURA turns the characters you admire into a realistic, personalised self-improvement plan: training, appearance, fashion, nutrition, lifestyle and mindset, with daily tasks and honest progress tracking.

| Part | Path | Stack |
|---|---|---|
| Mobile app (iOS + Android) | `apps/mobile` | Expo SDK 58, React Native, TypeScript, Expo Router, Zustand |
| AI orchestration API | `server` | FastAPI, Claude API (Anthropic SDK) |
| Database | `supabase` | Supabase Postgres, row-level security, Storage |
| Admin dashboard | `apps/admin` | Vite, React, supabase-js |
| Content (single source of truth) | `content` | JSON: characters, exercises, FAQ, styles, meals… |

The app is **local-first**: every core feature works on the device with no backend. Supabase (accounts, cloud backup), the AI server and RevenueCat (subscriptions) are each switched on by setting environment variables.

## Quick start

```bash
cd apps/mobile && npm install && npx expo start      # app (press i / a / w)
cd server && pip install -r requirements-dev.txt && uvicorn app.main:app --reload
cd apps/admin && npm install && npm run dev
```

Full instructions: [docs/SETUP.md](docs/SETUP.md) · Environment variables: [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) · Store release: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Acceptance status: [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)

## Tests

| Suite | Command | Covers |
|---|---|---|
| Mobile unit tests (46) | `cd apps/mobile && npm test` | plan generation, safety, daily tasks, progress, guide, orchestrator |
| Type checks | `npm run typecheck` in `apps/mobile` and `apps/admin` | |
| API tests (19) | `cd server && python -m pytest` | auth, limits, safety, actions whitelist, caching, webhooks, entitlements, deletion |
| Database / RLS (20 checks) | `scripts/test_db.sh` | user isolation, admin cannot read private data, cascade deletion, export |
| End-to-end (18) | `cd apps/mobile && node e2e/acceptance.mjs` (with the web dev server running) | acceptance tests 1–16, 19, 20 |

## Status

Built and verified in development. **Not published** to the App Store or Google Play — that requires your developer accounts, signing credentials and store review (see DEPLOYMENT.md).

Character names belong to their respective owners. AURA ships only original artwork (generated SVG emblems); the admin dashboard records a licence for any artwork added later.
