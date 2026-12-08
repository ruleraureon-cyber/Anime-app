import { DEFAULT_ASSESSMENT, generatePlan } from '../planGenerator';
import { logKey, nextWorkout, tasksForDate, todaysWorkout, workoutForDate } from '../dailyTasks';
import { achievementProgress, adherence, computeStats, currentStreak, personalBests, weekSummary } from '../progress';
import type { Plan, TaskLog, WorkoutLog } from '../types';

// 2026-12-07 is a Monday
const MON = '2026-12-07';
const TUE = '2026-12-08';
const WED = '2026-12-09';

function activePlan(): Plan {
  const p = generatePlan({ ...DEFAULT_ASSESSMENT, priorities: ['physique', 'appearance', 'lifestyle', 'mindset', 'nutrition'] }, [{ characterId: 'jin-woo', aspects: ['physique', 'mindset'] }]);
  return { ...p, activatedAt: `${MON}T08:00:00.000Z` };
}
const done = (date: string, taskId: string): TaskLog => ({ date, taskId, status: 'done', at: `${date}T10:00:00Z` });

describe('daily tasks', () => {
  it('no tasks before activation or without a plan', () => {
    expect(tasksForDate(null, MON, {})).toEqual([]);
    expect(tasksForDate(activePlan(), '2026-12-01', {})).toEqual([]);
  });
  it('workout on training days, at most 3 habits a day', () => {
    const p = activePlan();
    const mon = tasksForDate(p, MON, {});
    expect(mon[0].id).toBe('workout');
    expect(mon.filter((t) => t.kind === 'habit').length).toBeLessThanOrEqual(3);
    expect(tasksForDate(p, TUE, {}).some((t) => t.id === 'workout')).toBe(false);
  });
  it('rescheduling moves the workout to the new date', () => {
    const p = activePlan();
    const logs: Record<string, TaskLog> = { [logKey(MON, 'workout')]: { date: MON, taskId: 'workout', status: 'rescheduled', rescheduledTo: TUE, at: '' } };
    expect(tasksForDate(p, MON, logs).some((t) => t.id === 'workout')).toBe(false);
    const tue = tasksForDate(p, TUE, logs).find((t) => t.id === 'workout');
    expect(tue?.movedFrom).toBe(MON);
    expect(todaysWorkout(p, TUE, logs)?.id).toBe(workoutForDate(p, MON)!.id);
  });
  it('gentle restart reduces sets', () => {
    const p = { ...activePlan(), deloadUntil: WED };
    const normal = workoutForDate(activePlan(), MON)!;
    const deload = workoutForDate(p, MON)!;
    expect(deload.items[0].sets).toBe(Math.max(1, normal.items[0].sets - 1));
  });
  it('nextWorkout skips completed workouts', () => {
    const p = activePlan();
    const n = nextWorkout(p, MON, { [logKey(MON, 'workout')]: done(MON, 'workout') });
    expect(n?.date).toBe(WED);
  });
});

describe('progress', () => {
  it('adherence reflects only logged completions', () => {
    const p = activePlan();
    expect(adherence(p, MON, {}).pct).toBe(0);
    const tasks = tasksForDate(p, MON, {});
    const logs = Object.fromEntries(tasks.map((t) => [logKey(MON, t.id), done(MON, t.id)]));
    expect(adherence(p, MON, logs).pct).toBe(100);
  });
  it('streak counts consecutive days and today only when done', () => {
    const p = activePlan();
    const logs = { [logKey(MON, 'workout')]: done(MON, 'workout') };
    expect(currentStreak(p, TUE, logs)).toBe(1);
    const t = tasksForDate(p, TUE, {})[0];
    expect(currentStreak(p, TUE, { ...logs, [logKey(TUE, t.id)]: done(TUE, t.id) })).toBe(2);
    expect(currentStreak(p, WED, {})).toBe(0);
  });
  it('week summary counts planned workouts', () => {
    const s = weekSummary(activePlan(), TUE, {});
    expect(s.workoutsPlanned).toBe(3);
    expect(s.done).toBe(0);
  });
  it('personal bests ignore the first baseline', () => {
    const w = (id: string, date: string, reps: number): WorkoutLog => ({ id, date, templateId: 't', templateName: 'T', startedAt: date, finishedAt: `${date}T10:00Z`, sets: [{ exerciseId: 'push-up', setIndex: 0, reps }] });
    expect(personalBests([w('a', MON, 10)]).count).toBe(0);
    expect(personalBests([w('a', MON, 10), w('b', WED, 12)]).count).toBe(1);
  });
  it('achievements unlock from real stats only', () => {
    const p = activePlan();
    const stats = computeStats(p, MON, {}, [], []);
    expect(achievementProgress(stats).every((a) => !a.unlocked)).toBe(true);
    const stats2 = computeStats(p, MON, { [logKey(MON, 'workout')]: done(MON, 'workout') }, [], []);
    expect(achievementProgress(stats2).find((a) => a.achievement.id === 'first-step')!.unlocked).toBe(true);
  });
});
