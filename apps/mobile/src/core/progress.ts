import { ACHIEVEMENTS, getExercise } from './content';
import { addDays, dateRange, weekStart } from './dates';
import { logKey, tasksForDate } from './dailyTasks';
import type { Achievement, Plan, Reflection, SetLog, TaskLog, WorkoutLog } from './types';

export interface DayStat { date: string; planned: number; done: number }

export function dayStats(plan: Plan | null, from: string, to: string, logs: Record<string, TaskLog>): DayStat[] {
  return dateRange(from, to).map((date) => {
    const tasks = tasksForDate(plan, date, logs);
    const done = tasks.filter((t) => logs[logKey(date, t.id)]?.status === 'done').length;
    return { date, planned: tasks.length, done };
  });
}

/** Streak: consecutive days (back from today) with at least one completed activity. Days with nothing planned are neutral. Today only counts once something is done. */
export function currentStreak(plan: Plan | null, todayISO: string, logs: Record<string, TaskLog>): number {
  if (!plan?.activatedAt) return 0;
  const start = plan.activatedAt.slice(0, 10);
  let streak = 0;
  let d = todayISO;
  const todayStat = dayStats(plan, d, d, logs)[0];
  if (todayStat.done > 0) streak++;
  d = addDays(d, -1);
  while (d >= start) {
    const s = dayStats(plan, d, d, logs)[0];
    if (s.planned === 0) { d = addDays(d, -1); continue; }
    if (s.done === 0) break;
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

export interface WeekSummary { planned: number; done: number; workoutsPlanned: number; workoutsDone: number; days: DayStat[] }

export function weekSummary(plan: Plan | null, date: string, logs: Record<string, TaskLog>): WeekSummary {
  const s = weekStart(date);
  const days = dayStats(plan, s, addDays(s, 6), logs);
  let workoutsPlanned = 0;
  let workoutsDone = 0;
  for (const d of days) {
    const w = tasksForDate(plan, d.date, logs).find((t) => t.id === 'workout');
    if (w) { workoutsPlanned++; if (logs[logKey(d.date, 'workout')]?.status === 'done') workoutsDone++; }
  }
  return { planned: days.reduce((a, b) => a + b.planned, 0), done: days.reduce((a, b) => a + b.done, 0), workoutsPlanned, workoutsDone, days };
}

/** Transformation progress = plan adherence since activation (only what the user actually logged). */
export function adherence(plan: Plan | null, todayISO: string, logs: Record<string, TaskLog>): { planned: number; done: number; pct: number } {
  if (!plan?.activatedAt) return { planned: 0, done: 0, pct: 0 };
  const stats = dayStats(plan, plan.activatedAt.slice(0, 10), todayISO, logs);
  const planned = stats.reduce((a, b) => a + b.planned, 0);
  const done = stats.reduce((a, b) => a + b.done, 0);
  return { planned, done, pct: planned ? Math.round((done / planned) * 100) : 0 };
}

/** Epley estimated one-rep max, used only for weighted sets. */
export const estimate1RM = (weightKg: number, reps: number) => Math.round(weightKg * (1 + reps / 30) * 10) / 10;

export function setScore(s: SetLog): number {
  const ex = getExercise(s.exerciseId);
  if (ex?.weighted && s.weightKg && s.reps) return estimate1RM(s.weightKg, s.reps);
  return s.reps ?? s.seconds ?? 0;
}

export interface StrengthPoint { date: string; value: number }
/** Best score per exercise per workout, chronological. */
export function strengthHistory(workouts: WorkoutLog[], exerciseId: string): StrengthPoint[] {
  return [...workouts]
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
    .map((w) => ({ date: w.date, value: Math.max(0, ...w.sets.filter((s) => s.exerciseId === exerciseId).map(setScore)) }))
    .filter((p) => p.value > 0);
}

/** Number of times a workout beat the previous best for an exercise (first log is a baseline, not a record). */
export function personalBests(workouts: WorkoutLog[]): { count: number; latest: { exerciseId: string; value: number; date: string }[] } {
  const best = new Map<string, number>();
  let count = 0;
  const latest: { exerciseId: string; value: number; date: string }[] = [];
  for (const w of [...workouts].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))) {
    const perEx = new Map<string, number>();
    for (const s of w.sets) perEx.set(s.exerciseId, Math.max(perEx.get(s.exerciseId) ?? 0, setScore(s)));
    for (const [id, v] of perEx) {
      const prev = best.get(id);
      if (prev !== undefined && v > prev) { count++; latest.push({ exerciseId: id, value: v, date: w.date }); }
      if (prev === undefined || v > prev) best.set(id, v);
    }
  }
  return { count, latest: latest.slice(-5).reverse() };
}

export interface Stats { tasksCompleted: number; workouts: number; streak: number; habitLogs: number; personalBests: number; reflections: number; perfectWeeks: number }

export function computeStats(plan: Plan | null, todayISO: string, logs: Record<string, TaskLog>, workouts: WorkoutLog[], reflections: Reflection[]): Stats {
  const all = Object.values(logs).filter((l) => l.status === 'done');
  let perfectWeeks = 0;
  if (plan?.activatedAt) {
    const start = weekStart(plan.activatedAt.slice(0, 10));
    for (let w = start; addDays(w, 6) < todayISO; w = addDays(w, 7)) {
      const s = weekSummary(plan, w, logs);
      if (s.planned > 0 && s.done === s.planned) perfectWeeks++;
    }
  }
  return {
    tasksCompleted: all.length,
    workouts: workouts.length,
    streak: currentStreak(plan, todayISO, logs),
    habitLogs: all.filter((l) => l.taskId.startsWith('habit:')).length,
    personalBests: personalBests(workouts).count,
    reflections: reflections.length,
    perfectWeeks,
  };
}

const STAT_FOR: Record<string, keyof Stats> = {
  tasks_completed: 'tasksCompleted', workouts: 'workouts', streak: 'streak', habit_logs: 'habitLogs', personal_bests: 'personalBests', reflections: 'reflections', perfect_week: 'perfectWeeks',
};

export function achievementProgress(stats: Stats): { achievement: Achievement; unlocked: boolean; current: number }[] {
  return ACHIEVEMENTS.map((a) => {
    const current = stats[STAT_FOR[a.condition.type]] ?? 0;
    return { achievement: a, unlocked: current >= a.condition.value, current };
  });
}

export function nextMilestone(plan: Plan | null, stats: Stats) {
  if (!plan) return null;
  const val = (m: Plan['milestones'][number]) => (m.metric === 'workouts' ? stats.workouts : m.metric === 'streak' ? stats.streak : m.metric === 'habit_logs' ? stats.habitLogs : stats.tasksCompleted);
  const m = plan.milestones.find((x) => val(x) < x.target);
  return m ? { milestone: m, current: val(m), pct: Math.round((val(m) / m.target) * 100) } : null;
}

/** XP and level shown on Profile: derived from completed activity, never bought. */
export function xpAndLevel(stats: Stats) {
  const xp = stats.tasksCompleted * 10 + stats.workouts * 25 + stats.personalBests * 15 + stats.reflections * 10;
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  const nextLevelXp = Math.pow(level, 2) * 50;
  return { xp, level, nextLevelXp };
}
