# Environment variables

All variables are optional. Each one switches on a feature; leaving it empty keeps that feature off without breaking anything.

## Mobile — `apps/mobile/.env`
Values starting with `EXPO_PUBLIC_` are compiled into the app and are **public**. Never put a secret here.

| Variable | Purpose | If empty |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL | Device-only accounts, no cloud backup |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (safe to ship; RLS protects data) | as above |
| `EXPO_PUBLIC_AI_API_URL` | URL of the FastAPI server | Assistant uses FAQ + plan-based answers |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY` | RevenueCat public iOS SDK key | Premium screen says subscriptions aren't set up |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat public Android SDK key | as above |

## Server — `server/.env` (secret, never commit)
| Variable | Purpose | If empty |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API access | `/v1/chat` returns 503; the app falls back to offline answers |
| `SUPABASE_URL` | Project URL | Server keeps usage/subscriptions in memory (dev only) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key — **server only** | as above |
| `SUPABASE_JWT_SECRET` | Verifies user access tokens (HS256). If empty, the server uses the project's JWKS | Signed-in requests rejected unless JWKS is reachable |
| `REVENUECAT_WEBHOOK_AUTH` | Shared secret in RevenueCat's webhook Authorization header | Webhook rejects all calls |
| `STRIPE_WEBHOOK_SECRET` | Stripe signing secret (web subscriptions) | Stripe webhook rejects all calls |
| `ALLOWED_ORIGINS` | CORS origins for browsers (admin, web build) | No browser origins allowed |
| `FREE_DAILY_MESSAGES` / `PREMIUM_DAILY_MESSAGES` | AI messages per day (default 15 / 150) | defaults |
| `BURST_PER_MINUTE` | Per-user burst limit (default 8) | default |
| `MONTHLY_AI_BUDGET_USD` | Spend ceiling; AI pauses when reached (default 50) | default |
| `IMAGE_PROVIDER` | Enables Future Self AI illustrations once a provider is integrated | Endpoint returns 501 |

## Admin — `apps/admin/.env`
| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | Anon key. Admin powers come from `profiles.role` + RLS, never from a key |

## Where secrets live
- Service role key, Anthropic key, webhook secrets: server environment only (your host's secret manager).
- Store credentials (App Store Connect API key, Google Play service account JSON): EAS secrets or your CI — `google-play-service-account.json` is git-ignored.
