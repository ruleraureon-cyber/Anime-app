# Architecture

```
                ┌──────────── Mobile app (Expo, iOS/Android) ────────────┐
                │ 4 tabs: Home · Discover · My Transformation · Profile  │
                │ + floating AURA button (never opens by itself)         │
                │                                                        │
                │ core/ (pure TS, unit-tested)                           │
                │  planGenerator · dailyTasks · progress · safety        │
                │  guide (FAQ search + navigation) · orchestrator        │
                │ state/ Zustand, persisted per user on device           │
                │ services/ supabase · sync · ai · purchases · notifs    │
                └───────┬─────────────────────┬──────────────────┬──────┘
                        │ RLS-protected        │ HTTPS             │ store SDK
                        ▼                      ▼                   ▼
                 Supabase (Postgres,     FastAPI server       RevenueCat ──webhook──┐
                 Auth, Storage)  ◄─────  (service role)  ◄──────────────────────────┘
                        ▲                      │
                        │ anon key + role      ▼
                   Admin dashboard        Claude API
```

## Principles
- **Local-first.** The device store is the source of truth for the UI, so every core function works offline and when the AI is down. When cloud sync is on and the user consented to backup, changed collections are pushed to Supabase in the background.
- **Content is data.** `/content/*.json` is bundled into the app and seeded into the database for the admin dashboard.
- **Honest progress.** Progress is plan adherence (tasks done / tasks planned), logged workouts, personal bests, and the user's own optional measurements. Nothing is estimated that the user didn't log.
- **AI only when it adds value.** Assistant resolution order (`core/orchestrator.ts`): on-device safety screen → plan-change intents (confirmable) → FAQ and navigation → AI server → offline specialist built from the user's plan.

## AI orchestration (server)
1. Verify identity (Supabase JWT, or anonymous device id with free limits).
2. Safety screen the input again; crisis, eating-disorder, drug, medical and body-rating messages never reach the model.
3. Limits: burst per minute, daily messages (15 free / 150 premium, server-validated entitlement), monthly budget guard.
4. Router: the fast model (`claude-haiku-5-5`, low effort, JSON schema) picks one of 9 specialists — guide, fitness, appearance, fashion, nutrition, lifestyle, mindset, progress, character — and a complexity.
5. Specialist answer: simple → fast model; complex → `claude-opus-5-5` (medium effort, server-side refusal fallback). Output is constrained by a JSON schema to `{reply, actions[]}`; the shared rules + route list are prompt-cached.
6. Output validation: unsafe advice is replaced; minors get no calorie targets or max-effort lifting; actions are filtered to the route whitelist and the three allowed plan changes, which the user must confirm in the app.
7. Usage, tokens and cost are recorded per call (`ai_usage`); conversations are stored only for cloud accounts and are never visible to admins.

The user always sees one assistant, "AURA". Specialists are internal.

## Security and privacy
- Row-level security on every table; tested in `supabase/tests/rls_test.sql`.
- Admins can manage content and see aggregates, but there is **no policy** that lets staff read reflections, measurements, progress photos or AI messages.
- Progress photos: private bucket, path prefixed by user id, consent required, deletable.
- Premium is never granted by the client; only webhooks (RevenueCat/Stripe) write `subscriptions`.
- Account deletion removes storage files, then the auth user, which cascades to every user table.
- Data export: in-app JSON export of all on-device data; `export_my_data()` for cloud data.
- Ages 13+; under-18s get no calorie targets, no barbell/max work and a 9-hour sleep target.

## Freemium
| | Free | Premium |
|---|---|---|
| Plan, tasks, tracking, progress, guide | ✓ | ✓ |
| Inspirations combined | 1 | 5 |
| AI coach messages / day | 15 | 150 |
| Saved Future Self looks | 3 | 50 |
| AI illustrations | – | monthly allowance (once an image provider is integrated) |
