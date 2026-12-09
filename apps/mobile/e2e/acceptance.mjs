/**
 * End-to-end acceptance walkthrough against the web build of the app (same code as iOS/Android).
 * Start the app first:  EXPO_OFFLINE=1 npx expo start --web --port 8081
 * Then run:             node e2e/acceptance.mjs   (uses the pre-installed Playwright/Chromium)
 * Runs without Supabase or AI keys, so it also proves the core works during AI outages (test 20).
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.APP_URL ?? 'http://localhost:8081';
const SHOTS = process.env.SHOTS_DIR;
const results = [];
const pass = (n, what) => { results.push([n, true, what]); console.log(`PASS ${String(n).padStart(2)}  ${what}`); };
const fail = (n, what, e) => { results.push([n, false, what]); console.log(`FAIL ${String(n).padStart(2)}  ${what}\n        ${e?.message?.split('\n')[0] ?? e}`); };
async function step(n, what, fn) { try { await fn(); pass(n, what); } catch (e) { fail(n, what, e); } }

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', acceptDownloads: true });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('dialog', (d) => d.accept());
const text = (t) => p.getByText(t, { exact: true }).first();
const click = async (t) => { await text(t).click(); await p.waitForTimeout(400); };
const visible = async (t, timeout = 8000) => { await p.getByText(t).first().waitFor({ state: 'visible', timeout }); };
const shot = async (name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };

const email = `e2e-${Date.now()}@example.com`;
const password = 'correct-horse-battery';
const todayIdx = new Date().getDay();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

await p.goto(BASE, { waitUntil: 'networkidle', timeout: 120000 });

await step('1a', 'A new user can start straight away, without signing up', async () => {
  await visible('Free · no sign-up needed to start');
  await click('Get Started');
  await visible('Build your plan');
});

await step(2, 'A user can complete onboarding', async () => {
  await p.getByLabel('What should we call you? (optional)').fill('Sam');
  await p.getByLabel('Your age').fill('25');
  for (let i = 0; i < 15; i++) {
    if (await p.getByText('Activate my plan').count()) break;
    if (await p.getByText('Preferred days (optional', { exact: false }).count()) {
      // Make sure today is a training day so test 6 can log a workout.
      for (const d of [todayIdx, (todayIdx + 2) % 7, (todayIdx + 4) % 7]) await click(DAYS[d]);
    }
    await click((await p.getByText('Create my plan').count()) ? 'Create my plan' : 'Continue');
  }
  await visible('Activate my plan');
});

await step(4, 'A user can generate a personalised transformation plan', async () => {
  await shot('e2e-plan-review');
  await click('Activate my plan');
  await visible("Today's plan");
});

await step(5, 'A user can access the daily dashboard', async () => {
  await visible('Your week');
  await shot('e2e-home');
});

await step(7, 'A user can track habits', async () => {
  const habit = p.getByRole('checkbox').filter({ hasNot: p.getByText('workout') }).nth(1);
  const label = await habit.getAttribute('aria-label');
  await habit.click();
  await p.waitForTimeout(400);
  if (!(await p.getByLabel(`${label}, done`).count())) throw new Error(`habit "${label}" not marked done`);
});

await step(6, 'A user can complete and log a workout', async () => {
  await p.goto(`${BASE}/workout`); await p.waitForTimeout(1500);
  await p.getByLabel('Mark set 1 done').first().click();
  await p.waitForTimeout(300);
  await click('Finish workout');
  await visible('Workout saved.');
  await shot('e2e-progress');
});

await step(1, 'A new user can register — after trying the app — and keeps everything they did', async () => {
  await p.goto(`${BASE}/home`); await p.waitForTimeout(1500);
  await visible('Your progress is worth keeping');
  await shot('e2e-save-progress-nudge');
  await click('Save my progress');
  await p.getByLabel('Email').fill(email);
  await p.getByLabel('Password').fill(password);
  await click('Create free account');
  await p.waitForURL('**/home', { timeout: 8000 });
  await p.waitForTimeout(800);
  if (await p.getByText('Your progress is worth keeping').count()) throw new Error('nudge still shown after sign-up');
  await p.goto(`${BASE}/progress`); await p.waitForTimeout(1200);
  await visible('Workouts logged: 1');
});

await step(9, 'A user can view their progress', async () => {
  await visible('Workouts logged: 1');
});

await step(3, 'A user can discover and select anime inspirations', async () => {
  await p.goto(`${BASE}/discover`); await p.waitForTimeout(1200);
  await p.getByPlaceholder('Search characters, series or styles…').fill('Levi');
  await click('Levi Ackerman');
  await click('Choose as inspiration');
  await p.getByText('Choose as inspiration').last().click();
  await visible('Inspiration:');
});

await step(8, 'A user can access appearance and fashion recommendations', async () => {
  await p.goto(`${BASE}/category/appearance`); await visible('Morning');
  await p.goto(`${BASE}/category/fashion`); await visible('Key pieces');
});

await step(10, 'A user can change their transformation goals', async () => {
  await p.goto(`${BASE}/edit-plan`); await p.waitForTimeout(1200);
  for (let i = 0; i < 15; i++) {
    if (await p.getByText('Activate updated plan').count()) break;
    await click((await p.getByText('Create my plan').count()) ? 'Create my plan' : 'Continue');
  }
  await click('Activate updated plan');
  await p.goto(`${BASE}/transformation`); await visible('Your plan · v2');
});

await step(12, 'AURA Guide can explain application features', async () => {
  await p.goto(`${BASE}/assistant`); await p.waitForTimeout(1500);
  await p.getByLabel('Message AURA').fill('How does my transformation plan work?');
  await p.keyboard.press('Enter');
  await visible('From AURA help');
});

await step(13, 'AURA Guide can answer FAQ questions', async () => {
  await p.getByLabel('Message AURA').fill('How do I cancel my subscription?');
  await p.keyboard.press('Enter');
  await visible('Subscriptions are managed by Apple or Google');
});

await step(15, 'AURA routes specialist questions (offline nutrition specialist)', async () => {
  await p.getByLabel('Message AURA').fill('Give me some meal ideas for dinner');
  await p.keyboard.press('Enter');
  await visible('From your plan');
});

await step(11, 'AURA answers using the user\'s own context (plan, workouts)', async () => {
  await p.getByLabel('Message AURA').fill('I missed a few days');
  await p.keyboard.press('Enter');
  await visible('Set up gentle restart');
  await shot('e2e-assistant');
});

await step(14, 'AURA Guide can navigate users to relevant screens', async () => {
  await p.getByLabel('Message AURA').fill('Take me to my wardrobe');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  await p.getByText('Open', { exact: false }).filter({ hasText: 'Wardrobe' }).last().click();
  await p.waitForURL('**/wardrobe', { timeout: 8000 });
});

await step(16, 'User data persists after closing and reopening the app', async () => {
  const p2 = await ctx.newPage();
  await p2.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
  await p2.getByText('Workouts logged: 1').first().waitFor({ timeout: 10000 });
  await p2.close();
});

await step(19, 'Users can export or delete their personal data', async () => {
  await p.goto(`${BASE}/privacy`); await p.waitForTimeout(1200);
  const dl = p.waitForEvent('download', { timeout: 8000 });
  await click('Export my data');
  const file = await dl;
  if (!file.suggestedFilename().endsWith('.json')) throw new Error('export is not JSON');
  await click('Delete account');
  await visible('Get Started');
  await click('I already have an account · Sign In');
  await p.getByLabel('Email').fill(email);
  await p.getByLabel('Password').fill(password);
  await p.getByText('Sign in', { exact: true }).last().click();
  await visible('incorrect');
});

await step(20, 'Core functions remain available during AI outages (no AI server configured)', async () => {
  if (errors.length) throw new Error(`page errors: ${errors.slice(0, 3).join(' | ')}`);
});

await browser.close();
const failed = results.filter((r) => !r[1]);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
