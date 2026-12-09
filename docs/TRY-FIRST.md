# Try first, sign up later

New people use AURA immediately. Account creation and Premium are introduced only after they've seen what the app does.

## Flow

1. **Welcome → Get Started** opens the plan wizard directly as a *guest* (no email, no password). "I already have an account · Sign In" is still there for returning users.
2. **Guests get the whole core app**: the plan, daily tasks, workouts, tracking, progress, Discover, all six transformation areas, the help guide and Future Self Studio.
3. **A few extras need a free account**. These are the hooks that make signing up worth it:
   - Progress photos
   - Saving more than one Future Self look (guest 1, free 3, Premium 50)
   - More AI coach messages each day (guest 5, free 15, Premium 150, when the AI server is configured)
   - Buying Premium and cloud backup
4. **The "save your progress" prompt** (`core/nudges.ts → shouldAskForAccount`) appears on Home only after the first workout, three completed activities, or a return visit on a later day. It also appears on the "Workout saved" card and on Profile. "Later" hides it for 2 days.
5. **Creating an account or signing in keeps everything.** `adoptGuestData` moves the guest's on-device data into the account. In cloud mode it is marked for backup and pushed right away. It never overwrites an account that already has a plan.
6. **Premium is suggested later** (`shouldShowPremium`), and only to account holders who are clearly engaged: 3 workouts, 12 activities, a 4-day streak, or 5 days on the plan. It is never shown to guests or new users. "Later" hides it for 7 days.

## Where it lives

| What | File |
|---|---|
| Guest session | `services/auth.ts` (`guestSession`) |
| Timing rules and copy | `core/nudges.ts` (tests: `core/__tests__/nudges.test.ts`) |
| Moving data into the account | `state/data.ts` (`adoptGuestData`; tests: `core/__tests__/guestData.test.ts`) |
| Home prompt | `components/NudgeCard.tsx` |
| Sign-up screen with reasons and benefits | `components/AuthForm.tsx` (`askForAccount(reason)`) |
| Limits | `core/entitlements.ts` (`LIMITS.guest`) |
