import { shouldAskForAccount, shouldShowPremium, type NudgeInput } from '../nudges';

const now = new Date('2026-12-09T12:00:00Z');
const base: NudgeInput = {
  mode: 'guest', premium: false, now,
  stats: { tasksCompleted: 0, workouts: 0, streak: 0 },
  activatedAt: '2026-12-09T08:00:00Z',
  dismissed: { account: null, premium: null },
};

describe('try first, sign up later', () => {
  test('a brand-new guest is not asked for an account', () => {
    expect(shouldAskForAccount(base)).toBe(false);
  });
  test('guests are asked after their first workout, 3 activities, or on a later day', () => {
    expect(shouldAskForAccount({ ...base, stats: { ...base.stats, workouts: 1 } })).toBe(true);
    expect(shouldAskForAccount({ ...base, stats: { ...base.stats, tasksCompleted: 3 } })).toBe(true);
    expect(shouldAskForAccount({ ...base, activatedAt: '2026-12-08T08:00:00Z' })).toBe(true);
  });
  test('"Later" snoozes the account prompt for two days', () => {
    const engaged = { ...base, stats: { ...base.stats, workouts: 1 } };
    expect(shouldAskForAccount({ ...engaged, dismissed: { account: '2026-12-08T13:00:00Z', premium: null } })).toBe(false);
    expect(shouldAskForAccount({ ...engaged, dismissed: { account: '2026-12-06T12:00:00Z', premium: null } })).toBe(true);
  });
  test('account holders are never asked to sign up', () => {
    expect(shouldAskForAccount({ ...base, mode: 'device', stats: { ...base.stats, workouts: 5 } })).toBe(false);
  });
  test('Premium is never shown to guests, new users or Premium members', () => {
    const engaged = { ...base, stats: { tasksCompleted: 20, workouts: 4, streak: 5 } };
    expect(shouldShowPremium(engaged)).toBe(false);
    expect(shouldShowPremium({ ...base, mode: 'device' })).toBe(false);
    expect(shouldShowPremium({ ...engaged, mode: 'cloud', premium: true })).toBe(false);
    expect(shouldShowPremium({ ...engaged, mode: 'cloud' })).toBe(true);
  });
  test('"Later" snoozes Premium for a week', () => {
    const engaged = { ...base, mode: 'device' as const, stats: { tasksCompleted: 20, workouts: 4, streak: 5 } };
    expect(shouldShowPremium({ ...engaged, dismissed: { account: null, premium: '2026-12-05T12:00:00Z' } })).toBe(false);
    expect(shouldShowPremium({ ...engaged, dismissed: { account: null, premium: '2026-12-01T12:00:00Z' } })).toBe(true);
  });
});
